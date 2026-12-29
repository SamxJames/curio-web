import { guessForms, normalizeKey } from "../../lib/dig/normalize";
import { buildLookup, editDistance } from "../../lib/dig/match";
import { decodeDay, encodeDay } from "../../lib/dig/payload";
import { TIER_POINTS } from "../../lib/dig/score";
import type { DigPromptPlain, Tier } from "../../lib/dig/types";
import { buildGuard } from "./answers";
import type { DigSink } from "./sink";
import type { Candidate } from "./themes";
import { estimatedZipf, tierOf } from "./tiers";
import { fossilTypoCollides, MAX_DAY_CHARS } from "./validate";

/** Brings built days in line with today's word lists (pipeline fixes, 2026-11-07).
 *
 * Days are frozen once built: never re-drawn, never re-tiered (one exception, retierPrompt below). A repair only appends accepted-only
 * answers (tiered by tierOf, exactly as adjudication does) and, on days nobody has played yet,
 * takes out the words the prompt now excludes ("more" as a vegetable, "hyena" as a canid) and
 * stops showing the ones it now hides. The fossil is never touched, no word is re-tiered, and
 * today's day is left alone because it is CDN-cached until rollover. */

type PromptCtx = { zipf: Map<string, number>; guardLexicon: Set<string>; unplayed: boolean };

/** A typo of the fossil can only land on a word within a few edits of it (one typo, then one
 * more for a near miss, or a plural ending), so only those words need the full check. */
const NEAR_FOSSIL_EDITS = 3;
const CHARS_PER_WORD = 60;

export function repairPrompt(original: DigPromptPlain, c: Candidate, ctx: PromptCtx): { prompt: DigPromptPlain; added: string[]; removed: string[]; hidden: string[] } {
  const p: DigPromptPlain = structuredClone(original);
  const removed: string[] = [], hidden: string[] = [];
  if (ctx.unplayed && c.hidden?.size) {
    for (const a of p.answers) {
      if (a[2] === 1 && a[0] !== p.fossil.word && c.hidden.has(normalizeKey(a[0]))) { a[2] = 0; hidden.push(a[0]); }
    }
  }
  if (ctx.unplayed && c.excluded?.size) {
    const drop = new Set<number>();
    p.answers.forEach(([w], i) => {
      if (w !== p.fossil.word && c.excluded!.has(normalizeKey(w))) drop.add(i);
    });
    if (drop.size) {
      const remap = new Map<number, number>();
      const kept = p.answers.filter((a, i) => {
        if (drop.has(i)) { removed.push(a[0]); return false; }
        remap.set(i, remap.size);
        return true;
      });
      p.answers = kept;
      p.aliases = Object.fromEntries(Object.entries(p.aliases).flatMap(([k, i]) => (remap.has(i) ? [[k, remap.get(i)!]] : [])));
      p.stories = Object.fromEntries(Object.entries(p.stories).filter(([w]) => !removed.includes(w)));
    }
  }
  const added: string[] = [];
  const lookup = buildLookup(p);
  const fossilKey = normalizeKey(p.fossil.word);
  for (const w of c.accepted) {
    const key = normalizeKey(w);
    // The same test as checkGuess's "match", without its search for near misses, which is slow over a whole list.
    if (!key || guessForms(key).some((f) => lookup.keys.has(f))) continue;
    p.answers.push([w, tierOf(c, w, ctx.zipf), 0]);
    const fresh = !lookup.keys.has(key);
    if (fresh) lookup.keys.set(key, p.answers.length - 1);
    if (editDistance(key, fossilKey, NEAR_FOSSIL_EDITS) <= NEAR_FOSSIL_EDITS && fossilTypoCollides(p, p.fossil.word, lookup)) {
      p.answers.pop();
      if (fresh) lookup.keys.delete(key);
      continue;
    }
    added.push(w);
  }
  if (added.length || removed.length) p.guard = buildGuard(p.answers.map((a) => a[0]), p.aliases, ctx.guardLexicon);
  return { prompt: p, added, removed, hidden };
}

/** Sam's 2026-12-29 ruling: once, the days built before phrases had a frequency ("T-shirt" was Rare) take the new tiers,
 * where nobody has played them yet. It only ever lowers an answer's score, never the fossil's, and adds or removes
 * nothing. The build runs it a single time and records that in the manifest (`retiered`). */
export function retierPrompt(original: DigPromptPlain, tiers: Map<string, Tier>, zipf: Map<string, number>): { prompt: DigPromptPlain; lowered: number } {
  let lowered = 0;
  const answers = original.answers.map((a): DigPromptPlain["answers"][number] => {
    if (a[1] === "fossil" || a[0] === original.fossil.word) return a;
    const tier = tierOf({ tiers }, a[0], zipf);
    if (TIER_POINTS[tier] >= TIER_POINTS[a[1]]) return a;
    lowered++;
    return [a[0], tier, a[2]];
  });
  return { prompt: lowered ? { ...original, answers } : original, lowered };
}

export async function repairDays(
  sink: DigSink,
  candidates: Map<string, Candidate>,
  ctx: { today: string; zipf: Map<string, number>; guardLexicon: Set<string>; maxDayChars?: number;
    /** Set for the one run that re-tiers unplayed days: a prompt's hand-set tiers (catalogue.ts overridesFor). */
    retier?: (p: DigPromptPlain) => Map<string, Tier>;
  }
): Promise<{ amendedDays: number; added: number; removed: number; hidden: number; skippedOversize: number; retiered?: number }> {
  const cap = ctx.maxDayChars ?? MAX_DAY_CHARS;
  const manifest = await sink.readManifest();
  let amendedDays = 0, added = 0, removed = 0, hidden = 0, skippedOversize = 0, retiered = 0;
  for (const date of Object.keys(manifest?.days ?? {}).sort()) {
    if (date === ctx.today) continue;
    const stored = await sink.readDay(date);
    if (!stored) continue;
    let plain;
    try { plain = decodeDay(stored); } catch { throw new Error(`repair: day ${date} unreadable`); }
    const additions: { prompt: number; word: string }[] = [];
    let removedHere = 0, hiddenHere = 0, retieredHere = 0;
    plain.prompts = plain.prompts.map((stored, i) => {
      let p = stored;
      if (ctx.retier && date > ctx.today) {
        const r = retierPrompt(p, ctx.retier(p), ctx.zipf);
        retieredHere += r.lowered;
        p = r.prompt;
      }
      const c = candidates.get(p.id);
      if (!c) return p;
      const r = repairPrompt(p, c, { zipf: ctx.zipf, guardLexicon: ctx.guardLexicon, unplayed: date > ctx.today });
      r.added.forEach((word) => additions.push({ prompt: i, word }));
      removedHere += r.removed.length;
      hiddenHere += r.hidden.length;
      return r.prompt;
    });
    if (!additions.length && !removedHere && !hiddenHere && !retieredHere) continue;
    // Over the cap: take out the rarest additions first, and hand-picked ones last of all.
    const worth = (a: { prompt: number; word: string }) =>
      (candidates.get(plain.prompts[a.prompt].id)?.handPicked?.has(normalizeKey(a.word)) ? 10 : 0) + (estimatedZipf(a.word, ctx.zipf) ?? 0);
    additions.sort((a, b) => worth(b) - worth(a));
    let encoded = encodeDay(plain);
    for (let over = JSON.stringify(encoded).length - cap; over > 0 && additions.length; over = JSON.stringify(encoded).length - cap) {
      // In batches: a word costs about 25 characters plus its share of the guard list, and rebuilding the guard after
      // every single word took minutes on a full day.
      const touched = new Set<number>();
      for (let n = Math.max(1, Math.floor(over / CHARS_PER_WORD)); n > 0 && additions.length; n--) {
        const { prompt, word } = additions.pop()!;
        const answers = plain.prompts[prompt].answers;
        answers.splice(answers.findIndex((a) => a[0] === word && a[2] === 0), 1);
        touched.add(prompt);
        skippedOversize++;
      }
      for (const i of touched) { const p = plain.prompts[i]; p.guard = buildGuard(p.answers.map((a) => a[0]), p.aliases, ctx.guardLexicon); }
      encoded = encodeDay(plain);
    }
    if (JSON.stringify(encoded).length > cap) { skippedOversize++; continue; }
    if (!additions.length && !removedHere && !hiddenHere && !retieredHere) continue;
    await sink.writeDay(encoded);
    amendedDays++;
    added += additions.length;
    removed += removedHere;
    hidden += hiddenHere;
    retiered += retieredHere;
  }
  return { amendedDays, added, removed, hidden, skippedOversize, ...(ctx.retier ? { retiered } : {}) };
}
