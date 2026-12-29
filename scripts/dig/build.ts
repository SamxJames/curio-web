// The dig pipeline (docs/rarity-game/pipeline-design.md). Local by default (FileSink in
// .dig-out/); --publish writes to production Upstash and is refused outside GitHub Actions.
//   npm run dig:build -- --data <dir> [--out .dig-out] [--publish] [--days 45] [--today YYYY-MM-DD] [--catalogue <file>]
// --catalogue tries out a draft catalogue locally; it is refused with --publish.
// Public logs: counts only. Never print answers, fossils or future prompts.
import { appendFileSync } from "node:fs";
import path from "node:path";
import { flagValue } from "../languages/cli";
import { DAY_MS, dayKey, dayStart } from "../../lib/day";
import { getPuzzleForDate } from "../../lib/puzzle";
import { WORDS, getWordForDate } from "../../lib/words";
import { encodeDay } from "../../lib/dig/payload";
import { historyFromManifest, type DigManifest } from "../../lib/dig/keys";
import type { DigDayPlain, Tier } from "../../lib/dig/types";
import { buildLookup } from "../../lib/dig/match";
import { createFetcher } from "../demand/http";
import { loadWordfreq } from "./sources/wordfreq";
import { loadOewn } from "./sources/oewn";
import { readCompact } from "./sources/compact";
import { fetchWikidataLabels } from "./sources/wikidata";
import { indexWiktionary, usableWord } from "./wiktionary";
import { buildLexicon } from "./lexicon";
import { loadBlocklist } from "./blocklist";
import { loadCatalogue, overridesFor } from "./catalogue";
import { letterVariants, unknownExtraCategories, wikidataThemeCandidates, wordnetThemes, type Candidate } from "./themes";
import { originCandidates } from "./origins";
import { buildAliases, buildGuard, finishCandidate, floorProblems, fossilCandidates } from "./answers";
import { yearlyViews } from "./pageviews";
import { assignTiers, chooseFossil, fossilFactFor, toPlainPrompt, viewWordsFor } from "./fossil";
import { assignFamilies, daysBetween, drawablePools, forecastSupply, fossilsElsewhere, fossilsResting, isEligible, isFree, lastFossilUse, pickDay, type HistoryDay, type SupplyForecast } from "./assemble";
import { fossilTypoCollides, validateDay } from "./validate";
import { adjudicate } from "./adjudicate";
import { repairDays } from "./repair";
import { anthropicReviewer, reviewFailures, type ReviewResult } from "./review";
import { FileSink, RedisSink, type DigSink } from "./sink";

export type BuildStats = {
  themes: number; origins: number; letterVariants: number; built: number; retries: number; failedDates: number;
  bufferDays: number; poolThemes: number; poolOrigins: number;
  wikidata: Record<"fresh" | "cached" | "stale" | "missing" | "label-mismatch", number>;
  adjudication: { judged: number; accepted: number; amendedDays: number } | "failed";
  repair: { amendedDays: number; added: number; removed: number; hidden?: number; skippedOversize: number; retiered?: number } | "failed";
  /** Shadow-mode AI review of refused guesses: "off" means no API key was set. Absent in older stats. */
  review?: ReviewResult | "failed" | "off";
  /** Theme prompts off cooldown the day after the newest built day whose fossils are all resting. The draw
   * leaves them out; before 2026-11-15 it drew them and wasted salts. Absent in older stats. */
  spentThemes?: number;
  /** A trial draw of the days after the buffer (assemble.ts forecastSupply). Absent in older stats. */
  forecast?: SupplyForecast;
};

const GUARD_MIN_ZIPF = 2;
const BUFFER_FLOOR = 30, MIN_POOL_ORIGINS = 6, HEARTBEAT_STALE_DAYS = 3, MAX_SALTS = 10;
/** The spare-pool alarm for themes. 8 = the 5 themes a day needs plus 3 to spare; under the four-month fossil
 * rule the pool of free themes never fell below 9 in three simulated years, and every day was still filled.
 * (It was 20, counted on cooldowns alone, which could not see a prompt that had run out of fossils.) */
export const MIN_POOL_THEMES = 8;
/** How far past the newest built day the run looks for a day that cannot be drawn (forecastSupply). The run
 * fails if it finds one, a month before the builder would reach it. */
export const FORECAST_DAYS = 30;
const addDays = (d: string, n: number) => dayKey(new Date(dayStart(d).getTime() + n * DAY_MS));

/** Every date from today to today + target - 1 that is not built yet, earliest first. Holes
 * left by an earlier failed run are filled; a built date is never returned. */
export function datesToBuild(today: string, built: string[], target: number): string[] {
  const have = new Set(built);
  const out: string[] = [];
  for (let i = 0; i < target; i++) {
    const d = addDays(today, i);
    if (!have.has(d)) out.push(d);
  }
  return out;
}

/** The number of consecutive built days starting from today. A hole ends the buffer. */
export function bufferDaysFrom(today: string, built: string[]): number {
  const have = new Set(built);
  let n = 0;
  while (have.has(addDays(today, n))) n++;
  return n;
}

export function summaryLines(s: BuildStats): string[] {
  return [
    `Supply: ${s.themes} themes (${s.letterVariants} letter variants), ${s.origins} origin prompts pass the floor`,
    `Wikidata: ${s.wikidata.fresh} fresh, ${s.wikidata.cached} cached, ${s.wikidata.stale} stale, ${s.wikidata.missing} missing, ${s.wikidata["label-mismatch"]} label mismatches`,
    s.adjudication === "failed"
      ? "Adjudication: failed"
      : `Adjudication: ${s.adjudication.judged} judged, ${s.adjudication.accepted} accepted, ${s.adjudication.amendedDays} days amended`,
    s.repair === "failed"
      ? "Repair: failed"
      : `Repair: ${s.repair.amendedDays} days amended, ${s.repair.added} words added, ${s.repair.removed} excluded words removed, ${s.repair.hidden ?? 0} hidden from reveals, ${s.repair.skippedOversize} skipped for size${s.repair.retiered === undefined ? "" : `, ${s.repair.retiered} answers re-tiered on unplayed days (one time only)`}`,
    ...(s.review === undefined || s.review === "off"
      ? []
      : [s.review === "failed"
        ? "Review: failed"
        : `Review (shadow): ${s.review.considered} refused guesses, ${s.review.reviewed} newly reviewed, ${s.review.shouldAccept} the reviewer would accept, ${s.review.failedCalls} calls failed${s.review.failedCalls ? ` (${Object.entries(s.review.failures).map(([k, n]) => `${k} x${n}`).join(", ")})` : ""}`]),
    `Built: ${s.built} days (${s.retries} retries, ${s.failedDates} dates failed)`,
    `Buffer: ${s.bufferDays} days. Spare pool: ${s.poolThemes} themes, ${s.poolOrigins} origins${s.spentThemes === undefined ? "" : ` (${s.spentThemes} more themes are off cooldown with no fossil free)`}`,
    ...(s.forecast ? [`Forecast: ${s.forecast.unfilled} of the next ${s.forecast.days} days cannot be drawn; fewest free themes on any of them: ${s.forecast.fewestFreeThemes}`] : []),
  ];
}

/** True for the one run that lowers the scores of days built before phrases had a tier of their own (repair.ts
 * retierPrompt). A manifest with no days has nothing to lower. */
export const needsRetier = (m: DigManifest | null): boolean => !!m && !m.retiered && Object.keys(m.days).length > 0;

const MIN_SEED_SALT_CHARS = 16;

/** The draw is seeded with a secret (DIG_SEED_SALT) so the public code and data cannot recompute
 * future days. Publishing refuses to start without one; local runs use a fixed dev string.
 * The message names the variable only, never its value. */
export function resolveSeedSalt(publish: boolean, value: string | undefined): string {
  if (value && (!publish || value.length >= MIN_SEED_SALT_CHARS)) return value;
  if (!publish) return "local-dev";
  throw new Error(`DIG_SEED_SALT is missing or shorter than ${MIN_SEED_SALT_CHARS} characters`);
}

/** Only messages built word-free are printed; anything else could quote content, so just its name. */
export function safeErrorText(err: unknown): string {
  const safe = err instanceof Error && /^(pageviews failed|adjudicate:|repair:|review:|day |DIG_SEED_SALT )/.test(err.message);
  return safe ? (err as Error).message : err instanceof Error ? err.name : "unknown";
}

type AdjudicationResult = Awaited<ReturnType<typeof adjudicate>>;

/** Adjudication is a secondary feature: a failure in it must never stop days being built. */
export async function guardedAdjudication(run: () => Promise<AdjudicationResult>): Promise<{ ok: true; result: AdjudicationResult } | { ok: false; message: string }> {
  try {
    return { ok: true, result: await run() };
  } catch (err) {
    return { ok: false, message: safeErrorText(err) };
  }
}

/** The dig-health cron writes a heartbeat daily. A stale or unparseable one fails the run (fail
 * closed). A missing one fails only once the oldest built day is more than HEARTBEAT_STALE_DAYS
 * old, so the very first runs stay green. */
export function heartbeatProblem(heartbeat: string | null, builtDates: string[], today: string, nowMs: number): string | null {
  if (heartbeat) {
    const beat = Date.parse(heartbeat);
    return !Number.isFinite(beat) || nowMs - beat > HEARTBEAT_STALE_DAYS * DAY_MS ? "dig-health cron heartbeat is stale" : null;
  }
  const oldest = [...builtDates].sort()[0];
  return oldest && daysBetween(oldest, today) > HEARTBEAT_STALE_DAYS ? "dig-health cron heartbeat is missing" : null;
}

async function main() {
  const args = process.argv.slice(2);
  const data = flagValue(args, "--data") ?? "dig-data";
  const target = Number(flagValue(args, "--days") ?? 45);
  const today = flagValue(args, "--today") ?? dayKey();
  const publish = args.includes("--publish");
  // Resolved before any Redis client is built.
  const seedSalt = resolveSeedSalt(publish, process.env.DIG_SEED_SALT);
  const sink: DigSink = publish ? RedisSink.create() : new FileSink(flagValue(args, "--out") ?? ".dig-out");
  const cacheDir = path.join(data, "cache");

  const zipf = loadWordfreq(path.join(data, "wordfreq", "large_en.msgpack.gz"));
  const wn = loadOewn(path.join(data, "oewn", "english-wordnet-2025.xml.gz"));
  const blocked = loadBlocklist(data);
  const index = await indexWiktionary(readCompact(path.join(data, "derived", "en-compact.jsonl")), blocked);
  const lexicon = buildLexicon(zipf, index.info.keys());
  // The guard uses wordfreq words with Zipf ≥ 2 only: rarer entries (and Wiktionary-only headwords) are
  // rarely typed on purpose, many are misspellings of the very answers a near miss should offer, and
  // they pushed every day past MAX_DAY_CHARS.
  const guardLexicon = buildLexicon(new Map([...zipf].filter(([, z]) => z >= GUARD_MIN_ZIPF)), []);
  const draftCatalogue = flagValue(args, "--catalogue");
  if (publish && draftCatalogue) throw new Error("day builds from a draft catalogue cannot be published");
  const cat = loadCatalogue(draftCatalogue);
  const usable = (w: string) => usableWord(index, zipf, w);
  const curio = new Map(WORDS.map((w) => [w.word.toLowerCase(), { slug: w.slug, teaser: w.teaser }]));
  const curioLineage = new Map(WORDS.map((w) => [w.word.toLowerCase(), w.lineage]));
  const fetcher = createFetcher({ minGapMs: 25 });
  // WDQS rate-limits per client, and retrying a 60-second query timeout 5 times wastes the run:
  // Wikidata gets its own slow fetcher with a single retry.
  const wikidataFetcher = createFetcher({ minGapMs: 1000, attempts: 2 });

  const wikidata: BuildStats["wikidata"] = { fresh: 0, cached: 0, stale: 0, missing: 0, "label-mismatch": 0 };
  const wdThemes: { theme: (typeof cat.wikidataThemes)[number]; labels: Set<string> }[] = [];
  for (const theme of cat.wikidataThemes) {
    const r = await fetchWikidataLabels(theme, { fetcher: wikidataFetcher, cacheDir: path.join(cacheDir, "wikidata"), now: new Date() });
    wikidata[r.status]++;
    if (r.labels) wdThemes.push({ theme, labels: r.labels });
  }
  let extras = await sink.readExtras();
  // Every candidate passes through finishCandidate: adjudication extras, the catalogue's hand-picked, excluded
  // and hidden words, the blocklist, and one spelling per key.
  const withExtras = (c: Candidate): Candidate => finishCandidate(c, { cat, blocked, extras });
  const unknownCategories = unknownExtraCategories(cat, index);
  // Count only: a category name could hint at a future prompt.
  if (unknownCategories.length) console.log(`Catalogue: ${unknownCategories.length} extraCategories names are not in Wiktionary`);
  const fctx = { wn, index, zipf };
  const baseThemes = assignFamilies([...wordnetThemes(wn, index, zipf, cat), ...wikidataThemeCandidates(wdThemes, index, zipf)].map(withExtras));
  const letters = baseThemes.flatMap((t) => letterVariants(t, zipf)).map(withExtras);
  let themes = [...baseThemes, ...letters].filter((c) => floorProblems(c, fctx).length === 0);
  let origins = originCandidates(index, zipf, cat, curioLineage).map(withExtras).filter((c) => floorProblems(c, fctx).length === 0);
  const letterCount = letters.filter((c) => themes.includes(c)).length;
  const all = new Map([...themes, ...origins].map((c) => [c.id, c]));

  const failures: string[] = [];
  const judged = await guardedAdjudication(() => adjudicate(sink, all, { today, lexicon, guardLexicon, usable, blocked, zipf }));
  if (!judged.ok) {
    // Counts only: the job still builds days, then exits 1 at the end.
    console.error(`dig:build: adjudication failed (${judged.message})`);
    failures.push("adjudication failed");
  }
  const adjudication: BuildStats["adjudication"] = judged.ok ? judged.result : "failed";
  // Adjudication may have just added extras: merge them again so days built in this run include them.
  try { extras = await sink.readExtras(); } catch { /* keep the extras read before adjudication */ }
  themes = themes.map(withExtras);
  origins = origins.map(withExtras);

  // Shadow-mode blind AI review of the guesses the game refused (scripts/dig/review.ts): it records
  // verdicts for the admin page and changes no answer list. Secondary like adjudication: a failure
  // never stops days being built or fails the run, and with no ANTHROPIC_API_KEY it is skipped.
  let review: BuildStats["review"] = "off";
  const reviewKey = process.env.ANTHROPIC_API_KEY;
  if (reviewKey) {
    try {
      review = await reviewFailures(sink, new Map([...themes, ...origins].map((c) => [c.id, c])), { today, lexicon, usable, blocked }, anthropicReviewer(reviewKey));
    } catch (err) {
      console.error(`dig:build: review failed (${safeErrorText(err)})`);
      review = "failed";
    }
  }

  // Built days get the words today's lists accept (and lose stray senses if unplayed). Like
  // adjudication, a failure here never stops days being built; the run still exits 1 at the end.
  let repair: BuildStats["repair"] = "failed";
  try {
    const before = await sink.readManifest();
    const retierDue = needsRetier(before);
    repair = await repairDays(sink, new Map([...themes, ...origins].map((c) => [c.id, c])), {
      today, zipf, guardLexicon,
      ...(retierDue ? { retier: (p: { id: string; kind: "theme" | "origin" }) => overridesFor(cat, p) } : {}),
    });
    // Recorded only once every day is written. A run that fails part-way does it again, which is harmless: a score
    // already lowered is left alone.
    if (retierDue && before) await sink.writeManifest({ ...before, retiered: today });
  } catch (err) {
    console.error(`dig:build: repair failed (${safeErrorText(err)})`);
    failures.push("repair failed");
  }

  const manifest: DigManifest = (await sink.readManifest()) ?? { v: 1, lastRun: "", days: {}, poolThemes: 0, poolOrigins: 0, retiered: today };
  const history: HistoryDay[] = historyFromManifest(manifest);
  const storySlugs = new Set(WORDS.map((w) => w.slug));
  const definitions = new Map<string, string>();
  for (const [lemma, ids] of wn.synsetsOf) { const def = wn.synsets.get(ids[0])?.def; if (def) definitions.set(lemma, def); }
  const dailyWordsFor = (date: string) => {
    const out = new Set<string>();
    for (const d of [date, addDays(date, 1)]) {
      out.add(getWordForDate(dayStart(d)).word.toLowerCase());
      const p = getPuzzleForDate(dayStart(d));
      if (p) out.add(p.word.word.toLowerCase());
    }
    return out;
  };

  // A prompt's fossils: its candidates that have a fact to show. Still a little generous: a candidate promoted
  // to a Popular pick, or one a typo of which lands on another answer, is counted though the builder would skip
  // it (the first needs page views, the second is too slow to check for every prompt).
  const etymologyOf = (w: string) => index.info.get(w)?.etymology ?? "";
  const fossilCache = new Map<string, string[]>();
  const usableFossils = (c: Candidate) => {
    let list = fossilCache.get(c.id);
    if (!list) {
      list = fossilCandidates(c, fctx).filter((w) => fossilFactFor(w, { curio, definitions, etymology: etymologyOf, mustMention: c.kind === "origin" ? c.languages : undefined }) !== null);
      fossilCache.set(c.id, list);
    }
    return list;
  };

  let built = 0, retries = 0, failedDates = 0;
  for (const date of datesToBuild(today, Object.keys(manifest.days), target)) {
    // Every written day is frozen: a day on disk that the manifest doesn't know about is never overwritten.
    if (await sink.readDay(date)) throw new Error(`day ${date} exists but is not in the manifest`);
    let done = false;
    // Prompts found to have no usable fossil on this date (the cheap count above missed a page-view or typo
    // rule): later salts do not draw them again.
    const unusable = new Set<string>();
    for (let salt = 0; salt < MAX_SALTS && !done; salt++) {
      if (salt > 0) retries++;
      // Only prompts with a fossil that is not resting are offered to the draw. Offering every prompt was the
      // cause of the 2026-11 "no usable fossil" failures: each spent prompt drawn wasted a salt.
      const picks = pickDay(date, drawablePools({ themes, origins }, date, history, usableFossils, unusable), history, zipf, seedSalt, salt);
      // Another salt shuffles differently and may find a draw, so a failed one is not the end.
      // Reasons go to the log as positions and counts only: prompt ids would name future prompts.
      if (!picks) { console.log(`Date ${date} salt ${salt}: no draw fits the cooldowns`); continue; }
      const views = await yearlyViews(picks.flatMap((c, i) => viewWordsFor(c, zipf, salt * 31 + i)), { fetcher, cachePath: path.join(cacheDir, "pageviews.json"), now: new Date() });
      const daily = dailyWordsFor(date);
      const usedToday = new Set<string>();
      const prompts: DigDayPlain["prompts"] = [];
      for (const c of picks) {
        // A fossil rests for COOLDOWNS.fossilDays after this prompt used it, then may return (oldest first).
        const lastUsed = lastFossilUse(c.id, history);
        const resting = fossilsResting(lastUsed, date);
        const tiers = assignTiers(c, zipf, views);
        // Aliases and the guard don't depend on the fossil, so they're built first and the fossil
        // choice can skip words the validator would refuse (a typo landing on another answer).
        const aliases = buildAliases(c.accepted, index, wn);
        const guard = buildGuard(c.accepted, aliases, guardLexicon);
        const secret = { answers: c.accepted.map((w): [string, Tier, 0 | 1] => [w, "common", 1]), aliases, guard };
        const lookup = buildLookup(secret);
        const fossil = chooseFossil(c, {
          candidates: fossilCandidates(c, fctx), tiers, views, curio, definitions,
          etymology: (w) => index.info.get(w)?.etymology ?? "",
          exclude: new Set([...daily, ...usedToday, ...resting]),
          lastUsed,
          elsewhere: fossilsElsewhere(c.id, date, history),
          zipf,
          reject: (w) => fossilTypoCollides(secret, w, lookup),
          mustMention: c.kind === "origin" ? c.languages : undefined,
        });
        if (!fossil) { unusable.add(c.id); console.log(`Date ${date} salt ${salt}: no usable fossil for prompt ${prompts.length + 1}`); break; }
        usedToday.add(fossil.word);
        prompts.push(toPlainPrompt(c, tiers, fossil, aliases, guard, curio));
      }
      if (prompts.length !== 7) continue;
      const day: DigDayPlain = { v: 1, date, rejSample: 1, prompts };
      const entry = picks.map((c, i) => ({ id: c.id, base: c.base, fossil: prompts[i].fossil.word, ...(c.languages.length ? { languages: c.languages } : {}) }));
      const problems = validateDay(day, { history, storySlugs, dailyWords: daily, blocked, today: entry, handPicked: new Map(picks.map((c) => [c.id, c.handPicked ?? new Set<string>()])) });
      if (problems.length) {
        console.log(`Date ${date} salt ${salt}: ${problems.length} validation problems`);
        // Local runs only: prompt ids name future prompts, so they never reach the public Actions log.
        if (!publish) {
          for (const p of problems) console.log(`  ${p}`);
          const size = (v: unknown) => JSON.stringify(v).length;
          for (const p of day.prompts) console.log(`  size ${p.id}: answers ${p.answers.length}/${size(p.answers)} aliases ${size(p.aliases)} guard ${p.guard.length}/${size(p.guard)}`);
        }
        continue;
      }
      await sink.writeDay(encodeDay(day));
      manifest.days[date] = entry;
      history.push({ date, prompts: entry });
      // Persist the manifest with every day, so a later failure never leaves a written day unrecorded.
      manifest.lastRun = new Date().toISOString();
      await sink.writeManifest(manifest);
      built++;
      done = true;
    }
    if (!done) failedDates++;
  }

  const bufferDays = bufferDaysFrom(today, Object.keys(manifest.days));
  const furthest = Object.keys(manifest.days).sort().at(-1);
  const after = addDays(furthest ?? today, 1);
  // Spare = free to run the day after the newest built day: off cooldown, with a fossil that is not resting
  // (usableFossils, above).
  const free = (c: Candidate) => isFree(c, after, history, usableFossils(c));
  const spentThemes = themes.filter((c) => isEligible(c, after, history) && !free(c)).length;
  // Guard: draw the next FORECAST_DAYS days the way the builder will. A day that cannot be drawn fails this
  // run now, about a month before the builder would reach it. Counts only.
  const forecast = forecastSupply({ themes, origins }, history, usableFossils, zipf, { from: after, days: FORECAST_DAYS });
  manifest.poolThemes = themes.filter(free).length;
  manifest.poolOrigins = origins.filter(free).length;
  manifest.lastRun = new Date().toISOString();
  await sink.writeManifest(manifest);

  const stats: BuildStats = { themes: themes.length, origins: origins.length, letterVariants: letterCount, built, retries, failedDates, bufferDays, poolThemes: manifest.poolThemes, poolOrigins: manifest.poolOrigins, wikidata, adjudication, repair, review, spentThemes, forecast };
  const lines = summaryLines(stats);
  console.log(lines.join("\n"));
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.map((l) => `- ${l}`).join("\n") + "\n");

  if (failedDates > 0) failures.push(`${failedDates} dates could not be built`);
  if (bufferDays < BUFFER_FLOOR) failures.push(`buffer ${bufferDays} days < ${BUFFER_FLOOR}`);
  if (forecast.unfilled > 0) failures.push(`supply forecast: ${forecast.unfilled} of the next ${forecast.days} days cannot be drawn`);
  if (manifest.poolThemes < MIN_POOL_THEMES || manifest.poolOrigins < MIN_POOL_ORIGINS) failures.push(`spare pool below ${MIN_POOL_THEMES} themes / ${MIN_POOL_ORIGINS} origins`);
  const heartbeat = await sink.readHeartbeat();
  const heartbeatIssue = heartbeatProblem(heartbeat, Object.keys(manifest.days), today, Date.now());
  if (heartbeatIssue) failures.push(heartbeatIssue);
  if (failures.length) { console.error(`dig:build failed: ${failures.join("; ")}`); process.exit(1); }
}

if (process.argv[1]?.endsWith("build.ts")) {
  main().catch((err) => {
    console.error(`dig:build failed: ${safeErrorText(err)}`);
    process.exit(1);
  });
}
