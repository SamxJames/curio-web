import { normalizeKey } from "../../lib/dig/normalize";
import { tierFromZipf } from "../../lib/dig/score";
import type { Tier } from "../../lib/dig/types";
import type { Candidate } from "./themes";

/** Joining words say nothing about how rare a phrase is. */
const LINKS = new Set(["a", "an", "and", "at", "de", "in", "la", "n", "of", "on", "or", "s", "the", "to", "t", "x"]);

/** A word's Zipf, with an estimate for phrases. wordfreq holds single words only, so "T-shirt" and "living room"
 * used to count as unknown, which means Rare. A phrase can be no commoner than its rarest word: two everyday words
 * make a Familiar phrase, one less common word an Uncommon one, and a phrase holding a rare or unknown word is still
 * rare. The rule never makes a phrase Common; the catalogue's tierOverrides can. */
export function estimatedZipf(w: string, zipf: Map<string, number>): number | undefined {
  const lower = w.toLowerCase();
  const own = zipf.get(lower);
  if (own !== undefined) return own;
  const parts = lower.split(/[\s-]+/).filter(Boolean);
  if (parts.length < 2) return undefined;
  const joined = zipf.get(parts.join("")); // "yo-yo" is counted as "yoyo"
  const words = parts.filter((p) => !LINKS.has(p));
  let weakest = words.length ? Infinity : 0;
  for (const p of words) weakest = Math.min(weakest, zipf.get(p) ?? zipf.get(p.replace(/'s?$/, "")) ?? 0);
  // Familiar is 3 to 4 and Uncommon 2.3 to 3 (tierFromZipf). A rare word brings most of its phrase's use with it
  // ("petri dish"), so the drop shrinks as the weakest word gets rarer.
  const est = weakest >= 4 ? Math.min(3.9, weakest - 1) : weakest >= 2.6 ? 2.3 + (weakest - 2.6) * 0.49 : Math.max(0, weakest - 0.4);
  return Math.max(est, joined ?? 0) || undefined;
}

/** What an answer is worth in one prompt: the catalogue's hand-set tier if it has one ("negroni" is an obvious
 * cocktail however seldom it is written), else its frequency. New days and newly added words only: a built day is
 * never re-tiered. */
export function tierOf(c: Pick<Candidate, "tiers">, w: string, zipf: Map<string, number>): Tier {
  return c.tiers?.get(normalizeKey(w)) ?? tierFromZipf(estimatedZipf(w, zipf));
}
