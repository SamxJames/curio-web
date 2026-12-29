import path from "node:path";
import { WORDS } from "../../../lib/words";
import { createFetcher } from "../../demand/http";
import { finishCandidate } from "../answers";
import { assignFamilies } from "../assemble";
import { loadBlocklist } from "../blocklist";
import { loadCatalogue } from "../catalogue";
import { buildLexicon } from "../lexicon";
import { originCandidates } from "../origins";
import { readCompact } from "../sources/compact";
import { loadOewn } from "../sources/oewn";
import { fetchWikidataLabels } from "../sources/wikidata";
import { loadWordfreq } from "../sources/wordfreq";
import { letterVariants, wikidataThemeCandidates, wordnetThemes, type Candidate } from "../themes";
import { indexWiktionary } from "../wiktionary";

/** Every candidate prompt, finished as build.ts finishes them (without adjudication's extras, which live in Redis). */
export async function loadLists(data: string, catalogue?: string) {
  const zipf = loadWordfreq(path.join(data, "wordfreq", "large_en.msgpack.gz"));
  const wn = loadOewn(path.join(data, "oewn", "english-wordnet-2025.xml.gz"));
  const blocked = loadBlocklist(data);
  const index = await indexWiktionary(readCompact(path.join(data, "derived", "en-compact.jsonl")), blocked);
  const guardLexicon = buildLexicon(new Map([...zipf].filter(([, z]) => z >= 2)), []);
  const cat = loadCatalogue(catalogue);
  const fetcher = createFetcher({ minGapMs: 1000, attempts: 2 });
  const wd: Parameters<typeof wikidataThemeCandidates>[0] = [];
  for (const theme of cat.wikidataThemes) {
    try { const r = await fetchWikidataLabels(theme, { fetcher, cacheDir: path.join(data, "cache", "wikidata"), now: new Date() }); if (r.labels) wd.push({ theme, labels: r.labels }); } catch { /* skipped, as when Wikidata is down */ }
  }
  const finish = (c: Candidate) => finishCandidate(c, { cat, blocked });
  const base = assignFamilies([...wordnetThemes(wn, index, zipf, cat), ...wikidataThemeCandidates(wd, index, zipf)].map(finish));
  const letters = base.flatMap((t) => letterVariants(t, zipf)).map(finish);
  const origins = originCandidates(index, zipf, cat, new Map(WORDS.map((w) => [w.word.toLowerCase(), w.lineage]))).map(finish);
  const definitions = new Map<string, string>();
  for (const [lemma, ids] of wn.synsetsOf) { const def = wn.synsets.get(ids[0])?.def; if (def) definitions.set(lemma, def); }
  const curio = new Map(WORDS.map((w) => [w.word.toLowerCase(), { slug: w.slug, teaser: w.teaser }]));
  return { zipf, wn, index, cat, blocked, guardLexicon, definitions, curio, byId: new Map([...base, ...letters, ...origins].map((c) => [c.id, c])) };
}
