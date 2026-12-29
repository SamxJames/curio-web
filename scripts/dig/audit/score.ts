// Dig word audit: how fair the word lists are now (docs/dig-word-audit.md). Builds every publishable prompt's
// lists as build.ts does (no days, no page views, no Redis), then scores guess files and the fossil pools.
//   NODE_USE_ENV_PROXY=1 npx tsx --max-old-space-size=8192 scripts/dig/audit/score.ts --data <dig-data> --out <dir outside the repo> [--catalogue <file>] [--guesses a.txt,b.txt]
// Prints counts only. The files in --out hold answers: never commit them.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { buildLookup, checkGuess } from "../../../lib/dig/match";
import { presentableFact } from "../../../lib/dig/fact";
import type { Tier } from "../../../lib/dig/types";
import { assignTiers, fossilFactFor } from "../fossil";
import { buildAliases, buildGuard, fossilCandidates, floorProblems } from "../answers";
import { loadLists } from "./lists";
import { parseGuesses } from "./probe";

const flag = (name: string) => { const i = process.argv.indexOf(name); return i >= 0 ? process.argv[i + 1] : undefined; };
const pct = (n: number, d: number) => `${n}/${d} (${((100 * n) / Math.max(1, d)).toFixed(1)}%)`;

async function main() {
  const outDir = flag("--out")!;
  mkdirSync(outDir, { recursive: true });
  const L = await loadLists(flag("--data")!, flag("--catalogue"));
  const dir = path.join("scripts", "dig", "audit");
  const files = (flag("--guesses") ?? ["guesses.txt", "holdout.txt", "holdout2.txt"].map((f) => path.join(dir, f)).join(",")).split(",");
  const NONE = new Map<string, number>();
  for (const file of files) {
    const rows: { id: string; guess: string; bad: boolean; kind: string; hit?: string; tier?: Tier }[] = [];
    let missing = 0;
    for (const [id, list] of parseGuesses(readFileSync(file, "utf8"))) {
      const c = L.byId.get(id);
      if (!c) { missing++; continue; }
      const tiers = assignTiers(c, L.zipf, NONE), aliases = buildAliases(c.accepted, L.index, L.wn);
      const lookup = buildLookup({ answers: c.accepted.map((w) => [w, tiers.get(w)!, 1]), aliases, guard: buildGuard(c.accepted, aliases, L.guardLexicon) });
      for (const g of list) {
        const r = checkGuess(lookup, g.guess);
        const hit = r.kind === "match" || r.kind === "near" ? c.accepted[r.index] : undefined;
        rows.push({ id, guess: g.guess, bad: g.shouldReject, kind: r.kind, hit, tier: hit ? tiers.get(hit) : undefined });
      }
    }
    const fair = rows.filter((r) => !r.bad), refused = fair.filter((r) => r.kind !== "match");
    const origin = (r: { id: string }) => r.id.startsWith("origin");
    const phrases = fair.filter((r) => r.kind === "match" && /[ -]/.test(r.guess)), rare = (rs: typeof rows) => rs.filter((r) => r.tier === "rare").length;
    console.log(`${path.basename(file)}: refused ${pct(refused.length, fair.length)} | themes ${pct(refused.filter((r) => !origin(r)).length, fair.filter((r) => !origin(r)).length)} | origins ${pct(refused.filter(origin).length, fair.filter(origin).length)}${missing ? ` | ${missing} prompts not in the lists` : ""}`);
    console.log(`   accepted phrases scored Rare ${pct(rare(phrases), phrases.length)} | all accepted scored Rare ${pct(rare(fair.filter((r) => r.kind === "match")), fair.length - refused.length)} | wrong guesses accepted ${pct(rows.filter((r) => r.bad && r.kind === "match").length, rows.filter((r) => r.bad).length)}`);
    writeFileSync(path.join(outDir, `${path.basename(file, ".txt")}.json`), JSON.stringify(rows));
  }
  const live = [...L.byId.values()].filter((c) => !floorProblems(c, L).length);
  const lists: Record<string, unknown> = {};
  let pool = 0, readable = 0; const poolSizes: number[] = [];
  for (const c of L.byId.values()) {
    const tiers = assignTiers(c, L.zipf, NONE);
    const fossils = fossilCandidates(c, L).flatMap((w) => {
      const f = fossilFactFor(w, { curio: L.curio, definitions: L.definitions, etymology: (x) => L.index.info.get(x)?.etymology ?? "", mustMention: c.kind === "origin" ? c.languages : undefined });
      return f ? [{ ...f, readable: presentableFact(f) !== null, zipf: L.zipf.get(w) ?? null }] : [];
    });
    if (live.includes(c) && c.kind === "theme") { pool += fossils.length; readable += fossils.filter((f) => f.readable).length; poolSizes.push(fossils.length); }
    lists[c.id] = { text: c.text, problems: floorProblems(c, L), core: c.core, accepted: c.accepted.map((w) => [w, tiers.get(w)]), fossils };
  }
  poolSizes.sort((a, b) => a - b);
  console.log(`publishable: ${live.filter((c) => c.kind === "theme").length} themes, ${live.filter((c) => c.kind === "origin").length} origins | theme fossil candidates: median ${poolSizes[poolSizes.length >> 1]}, six or fewer ${poolSizes.filter((n) => n <= 6).length}, with a readable fact ${pct(readable, pool)}`);
  writeFileSync(path.join(outDir, "lists.json"), JSON.stringify(lists));
}

main().catch((e) => { console.error(e); process.exit(1); });
