import { BAD_TAGS, NOT_ANSWER_TAGS, type CompactEntry } from "./sources/compact";

/** Three strengths of the same question, by who sees the word.
 * - `offensive` and `obsolete` decide whether a player may type it: blocklisted, or more rude senses than clean ones
 *   (obsolete: no clean sense is current). "Cougar", "python" and "banshee" each have one of each,
 *   and are good answers.
 * - `rude` and `adult` decide whether we show it: at least as many rude senses as clean ones, or filed under one of
 *   ADULT_CATEGORIES. `proper` (Wiktionary only has it capitalised, "Komodo dragon") is not shown either.
 * - The strict pair decides whether it may be a fossil: any entry with an offensive sense, and every entry
 *   carrying an obsolete tag. */
export type WordInfo = {
  ok: boolean; noun: boolean; offensive: boolean; obsolete: boolean; rude: boolean; adult: boolean; proper: boolean;
  strictOffensive: boolean; strictObsolete: boolean; aliases: string[]; etymology: string;
};
export type WiktionaryIndex = {
  info: Map<string, WordInfo>;
  /** "Fruits" (from "en:Fruits") → words */
  categories: Map<string, Set<string>>;
  /** "Arabic" (from "English terms derived from Arabic") → words */
  originCategory: Map<string, Set<string>>;
  /** "ar" (from etymology templates) → words */
  originTemplate: Map<string, Set<string>>;
};

const SHAPE = /^[a-z][a-z' -]*[a-z]$/;
const MAX_WORDS = 4, MAX_SHOWN_WORDS = 2;
/** Wiktionary categories (pornography, child abuse, sexual violence and the like) whose words are never shown.
 * Compared as whole names: a loose match on "rape" would also take "Grapevines" and "Grape cultivars". */
export const ADULT_CATEGORIES: ReadonlySet<string> = new Set([
  "Pornography", "Japanese pornography", "Erotic literature", "Sex positions", "Masturbation",
  "Pedophilia", "Child abuse", "Rape", "Incest",
]);
/** The category sits on the whole page, so "lemon", "queen" and "starfish" carry one too. A word with this many
 * clean senses is an ordinary word with a rude corner; the explicit ones have four or fewer. */
const ORDINARY_SENSES = 5;
const OK_POS = new Set(["noun", "verb", "adj", "adv"]);
const BAD = BAD_TAGS;
const NOT_ANSWER = NOT_ANSWER_TAGS;

function add(map: Map<string, Set<string>>, key: string, w: string) {
  const set = map.get(key) ?? new Set<string>();
  set.add(w);
  map.set(key, set);
}

/** One pass over the compact dump. Keeps headwords of up to four words and 24 characters. A capitalised one counts
 * only as a common noun ("Komodo dragon", "Labrador"; never the name "China"), under its lower-case spelling. */
export async function indexWiktionary(
  entries: AsyncIterable<CompactEntry> | Iterable<CompactEntry>,
  badWords: Set<string>
): Promise<WiktionaryIndex> {
  const idx: WiktionaryIndex = { info: new Map(), categories: new Map(), originCategory: new Map(), originTemplate: new Map() };
  // Sense counts summed over a word's entries (format 2 compact files only).
  const senses = new Map<string, { usable: number; bad: number; live: number }>();
  for await (const e of entries as AsyncIterable<CompactEntry>) {
    const w = e.w.toLowerCase(), capital = w !== e.w;
    if (!SHAPE.test(w) || w.length > 24 || w.split(" ").length > MAX_WORDS) continue;
    // A longer phrase counts as a thing ("hole in one"), not as a saying ("throw someone a curve").
    if (w.split(" ").length > MAX_SHOWN_WORDS && e.pos !== "noun") continue;
    // Four letters: shorter capitalised nouns are mostly initials and codes.
    if (capital && (e.pos !== "noun" || w.length < 4)) continue;
    const seen = idx.info.get(w);
    // The lower-case word is the one a player means, so it replaces a capitalised twin ("Shanghai" does not make "to
    // shanghai" a Chinese word), whichever comes first in the file.
    if (capital && seen && !seen.proper) continue;
    const prev = !capital && seen?.proper ? undefined : seen;
    if (!prev && seen) {
      senses.delete(w);
      for (const map of [idx.categories, idx.originCategory, idx.originTemplate]) for (const set of map.values()) set.delete(w);
    }
    const counted = e.k !== undefined;
    const strictPasses = OK_POS.has(e.pos) && !e.g.some((t) => NOT_ANSWER.has(t));
    const passes = counted ? OK_POS.has(e.pos) && e.k! > 0 : strictPasses;
    const obsoleteEntry = e.g.includes("obsolete") || e.g.includes("archaic");
    const strictOffensive = (prev?.strictOffensive ?? false) || e.g.some((t) => BAD.has(t)) || badWords.has(w);
    const strictObsolete = prev ? prev.strictObsolete && obsoleteEntry : obsoleteEntry;
    let offensive = strictOffensive, obsolete = strictObsolete, rude = strictOffensive;
    if (counted) {
      const s = senses.get(w) ?? { usable: 0, bad: 0, live: 0 };
      if (OK_POS.has(e.pos)) { s.usable += e.k!; s.live += e.l ?? 0; }
      s.bad += e.b ?? 0;
      senses.set(w, s);
      offensive = badWords.has(w) || s.bad > s.usable;
      rude = badWords.has(w) || (s.bad > 0 && s.bad >= s.usable);
      obsolete = s.live === 0;
    }
    idx.info.set(w, {
      ok: (prev?.ok ?? false) || passes,
      noun: (prev?.noun ?? false) || (passes && e.pos === "noun"),
      offensive, obsolete, rude, proper: capital, strictOffensive, strictObsolete,
      adult: false,
      aliases: [...new Set([...(prev?.aliases ?? []), ...e.f])].slice(0, 8),
      etymology: prev?.etymology || e.et,
    });
    categorise(idx, e, w);
  }
  for (const name of ADULT_CATEGORIES) for (const w of idx.categories.get(name) ?? []) {
    const i = idx.info.get(w);
    // "Oyakodon" and "ekiben" are meals first.
    if (i && (senses.get(w)?.usable ?? 0) < ORDINARY_SENSES && !idx.categories.get("Foods")?.has(w)) i.adult = true;
  }
  return idx;
}

function categorise(idx: WiktionaryIndex, e: CompactEntry, w: string) {
  for (const c of e.c) {
    if (c.startsWith("en:")) add(idx.categories, c.slice(3), w);
    const o = c.match(/^English terms (?:borrowed|derived) from (.+)$/);
    if (o) add(idx.originCategory, o[1], w);
  }
  for (const t of e.e) add(idx.originTemplate, t.split(":")[1], w);
}

/** A usable word fit to be shown to every player (the core list, so also the fossil). Phrases of three or four words
 * and capitalised entries only count when typed, as they did not count at all before. */
export function showableWord(index: WiktionaryIndex, zipf: Map<string, number>, w: string): boolean {
  const i = index.info.get(w);
  return usableWord(index, zipf, w) && !i!.rude && !i!.adult && !i!.proper && w.split(" ").length <= MAX_SHOWN_WORDS;
}

/** The pipeline-design §5 word filter. Obsolete words pass only if wordfreq knows them. */
export function usableWord(index: WiktionaryIndex, zipf: Map<string, number>, w: string): boolean {
  const i = index.info.get(w);
  return !!i && i.ok && !i.offensive && (!i.obsolete || zipf.has(w));
}
