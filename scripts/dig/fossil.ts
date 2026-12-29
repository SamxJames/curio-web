import { presentableFact } from "../../lib/dig/fact";
import { normalizeKey } from "../../lib/dig/normalize";
import { ETYMOLOGY_CHARS } from "./sources/compact";
import type { DigFossil, DigPromptPlain, Tier } from "../../lib/dig/types";
import type { Candidate } from "./themes";
import { tierOf } from "./tiers";

const median = (xs: number[]) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** The words whose pageviews we need: up to 60 rare core words for the median (seeded
 * sample) plus up to 150 Uncommon/Rare core words with Zipf ≥ 1.3, the plausible famous ones. */
export function viewWordsFor(c: Candidate, zipf: Map<string, number>, seed: number): string[] {
  const rare = c.core.filter((w) => (zipf.get(w) ?? 0) < 2.3);
  let s = seed >>> 0;
  const rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const sample = [...rare].sort(() => rand() - 0.5).slice(0, 60);
  const famous = c.core.filter((w) => { const z = zipf.get(w) ?? 0; return z < 3 && z >= 1.3; })
    .sort((a, b) => (zipf.get(b) ?? 0) - (zipf.get(a) ?? 0)).slice(0, 150);
  return [...new Set([...sample, ...famous])];
}

/** pipeline-design §6: absolute Zipf tiers with the catalogue's hand-set ones on top (tierOf), then at most two Uncommon/Rare core words whose
 * views are ≥ 4× the median of the prompt's rare words become Popular picks. */
export function assignTiers(c: Candidate, zipf: Map<string, number>, views: Map<string, number>): Map<string, Tier> {
  const tiers = new Map<string, Tier>();
  for (const w of c.accepted) tiers.set(w, tierOf(c, w, zipf));
  const rareViews = c.core.filter((w) => tiers.get(w) === "rare" && views.has(w)).map((w) => views.get(w)!);
  const m = median(rareViews);
  // Popular picks are off when the median is 0, since 4 × 0 would promote any word with views.
  if (m > 0) {
    c.core
      .filter((w) => !c.tiers?.has(normalizeKey(w)) && (tiers.get(w) === "rare" || tiers.get(w) === "uncommon") && (views.get(w) ?? 0) >= 4 * m)
      .sort((a, b) => (views.get(b) ?? 0) - (views.get(a) ?? 0) || a.localeCompare(b))
      .slice(0, 2)
      .forEach((w) => tiers.set(w, "popular"));
  }
  return tiers;
}

const MAX_FACT = 140;

/** The first clause of a Wiktionary etymology, trimmed to 140 characters, or null. */
const OPENERS = "(“[«", CLOSERS = ")”]»";

/** Wiktionary prefixes some etymologies with an "Etymology tree" (one ancestor per line, ending at
 * "English <word>"). The prose comes after it; a tree with no prose gives "". */
function stripTree(text: string): string {
  const t = text.trim();
  if (!t.startsWith("Etymology tree")) return t;
  const lines = t.split("\n");
  const end = lines.findLastIndex((l) => /^English\s/.test(l));
  return end >= 0 ? lines.slice(end + 1).join(" ").trim() : "";
}

/** Index of the outermost bracket or quote left open at the end of `s`, or -1. */
function firstUnclosed(s: string): number {
  const open: number[] = [];
  for (let i = 0; i < s.length; i++) {
    if (OPENERS.includes(s[i])) open.push(i);
    else if (CLOSERS.includes(s[i])) open.pop();
  }
  return open[0] ?? -1;
}

/** `text` (tree stripped, whitespace collapsed) up to the first of `stops` outside brackets that
 * ends a sentence or clause. `stopped` is false when the text ran out first. */
function leading(text: string, stops: string): { text: string; stopped: boolean } {
  const t = stripTree(text).replace(/\s+/g, " ");
  let depth = 0;
  for (let i = 0; i < t.length; i++) {
    if (OPENERS.includes(t[i])) depth++;
    else if (CLOSERS.includes(t[i])) depth = Math.max(0, depth - 1);
    else if (depth === 0 && stops.includes(t[i]) && (i + 1 === t.length || t[i + 1] === " ")) return { text: t.slice(0, i).trim(), stopped: true };
  }
  return { text: t.trim(), stopped: false };
}

/** The etymology's first sentence: the word's main line of descent, used to check an origin claim. */
export const etymologySentence = (text: string): string => leading(text, ".").text;

/** The first clause (up to a "." or ";" outside brackets), capped at 140 characters without
 * leaving a bracket or quote open. A clause the compact file cut off (no stop before its
 * ETYMOLOGY_CHARS limit) loses its partial last word and ends in "…". */
const MIN_CUT_FACT = 25, MIN_FACT = 15;

export function etymologyFact(text: string): string | null {
  const { text: first, stopped } = leading(text, ".;");
  // A pointer elsewhere ("See the etymology of the corresponding lemma form") or a bare label
  // ("Unknown", "Imitative") tells a player nothing: no fact, so the next candidate gets a turn.
  if (!first || first.length < MIN_FACT || /^see\b|corresponding lemma/i.test(first)) return null;
  const cutOff = !stopped && text.length >= ETYMOLOGY_CHARS;
  if (!cutOff && first.length <= MAX_FACT && firstUnclosed(first) < 0) return first;
  let cut = first.slice(0, Math.min(first.length, MAX_FACT - 1));
  // A cut-off clause always loses its partial last word; an over-long one is cut at a space past 40.
  if (cutOff) cut = cut.slice(0, Math.max(0, cut.lastIndexOf(" ")));
  else if (first.length > MAX_FACT) cut = cut.slice(0, cut.lastIndexOf(" ") > 40 ? cut.lastIndexOf(" ") : cut.length);
  const open = firstUnclosed(cut);
  if (open >= 0) cut = cut.slice(0, open);
  cut = cut.replace(/[\s,;:]+$/, "");
  // What survives of a cut-off clause can be a stub ("From Old Norse…"): no fact is better.
  if (cutOff && cut.length < MIN_CUT_FACT) return null;
  return cut ? `${cut}…` : null;
}

const OTHER_SCRIPT = "[^\\p{Script=Latin}\\p{Script=Common}\\p{Script=Inherited}]";
/** A run of another script, with the bracket Wiktionary puts after it: "قَهْوَة (qahwa, “coffee”)". */
const SCRIPT_RUN = new RegExp(`${OTHER_SCRIPT}(?:[^“”(),;.]*${OTHER_SCRIPT})?[\\p{Script=Inherited}]*(?:\\s*\\(([^()]*)\\))?`, "gu");

/** The etymology's opening as a sentence the game will show (presentableFact), or null. Many etymologies fail that
 * test only because they quote another script or run long. Another script gives way to the spelling in our letters
 * that Wiktionary puts beside it, and a long line of descent stops at the last comma that fits, before any
 * reconstructed form ("*kawa"). */
export function readableEtymology(text: string): string | null {
  const { text: clause, stopped } = leading(text, ".;");
  if (/^see\b|corresponding lemma/i.test(clause)) return null;
  const latin = clause
    .replace(SCRIPT_RUN, (_all, inner?: string) => {
      const [, spelling, rest] = inner?.match(/^([^“,]*)(?:,\s*)?(.*)$/) ?? [];
      return [spelling?.trim(), rest ? `(${rest})` : ""].filter(Boolean).join(" ");
    })
    .replace(/\s+([,)])/g, "$1").replace(/\s+/g, " ").trim();
  const fits = (s: string) => !/\b(?:and|as|by|derived|from|in|of|or|perhaps|possibly|probably|through|ultimately|via|with)(?:,|$)/.test(s) && s.length <= MAX_FACT && firstUnclosed(s) < 0 && presentableFact({ fact: s }) !== null;
  if ((stopped || text.length < ETYMOLOGY_CHARS) && fits(latin)) return latin;
  let depth = 0, best: string | null = null;
  for (let i = 0; i < latin.length && i <= MAX_FACT; i++) {
    if (OPENERS.includes(latin[i])) depth++;
    else if (CLOSERS.includes(latin[i])) depth = Math.max(0, depth - 1);
    else if (depth === 0 && latin[i] === "," && fits(latin.slice(0, i))) best = latin.slice(0, i);
  }
  return best;
}

export const fold = (s: string) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();

export type FossilCtx = {
  candidates: string[];
  tiers: Map<string, Tier>;
  views: Map<string, number>;
  curio: Map<string, { slug: string; teaser: string }>;
  definitions: Map<string, string>;
  etymology: (w: string) => string;
  /** Today's/tomorrow's daily word and /play answer, fossils already used today, and the fossils
   * this prompt used in the last COOLDOWNS.fossilDays (still resting). */
  exclude: Set<string>;
  /** Words the validator would refuse as this prompt's fossil (validate.ts fossilTypoCollides). */
  reject?: (w: string) => boolean;
  /** When this prompt last used each fossil (assemble.ts lastFossilUse). A fossil it has never used is always
   * preferred; when none is left, the one used longest ago returns. Resting fossils are in `exclude`. */
  lastUsed?: Map<string, string>;
  /** Fossils other prompts used lately (assemble.ts fossilsElsewhere): taken only when no other new one is left,
   * so "bedbug" is not the fossil for an insect, an arthropod and a word with B in one season. */
  elsewhere?: ReadonlySet<string>;
  /** The frequency table: a word it lists is one people are known to use, and it shows up a plain compound. */
  zipf?: Map<string, number>;
  /** Origin prompts: a sourced fact must name one of these languages (a word can have several
   * etymologies, and the first may be the wrong one). Curio teasers are exempt. */
  mustMention?: string[];
};

/** Trims a fact to 140 characters or fewer: at the last space in the first 140, plus an ellipsis. */
function clampFact(text: string): string {
  const t = text.trim();
  if (t.length <= MAX_FACT) return t;
  const head = t.slice(0, MAX_FACT);
  const space = head.lastIndexOf(" ");
  return `${(space > 0 ? head.slice(0, space) : head.slice(0, MAX_FACT - 1)).trimEnd()}…`;
}

/** The fossil a word would make, with the fact it would be shown with: a Curio story word's teaser, else a
 * sourced fact (etymology, then definition) that, for an origin prompt, names one of its languages. A fact the
 * game will show comes before one it hides as dictionary notation (presentableFact). Null when
 * the word has no usable fact. chooseFossil picks with it, and the spare-pool count uses it so that a
 * candidate with no fact is not counted as a fossil the prompt still has. */
export function fossilFactFor(w: string, ctx: Pick<FossilCtx, "curio" | "definitions" | "etymology" | "mustMention">): DigFossil | null {
  const story = ctx.curio.get(w);
  if (story && story.teaser.trim() !== "") return { word: w, fact: clampFact(story.teaser), story: story.slug };
  const etymology = ctx.etymology(w), definition = etymologyFact(ctx.definitions.get(w) ?? "");
  const facts = [etymologyFact(etymology), readableEtymology(etymology), definition && definition[0].toUpperCase() + definition.slice(1)]
    .filter((f): f is string => !!f)
    .filter((f) => !ctx.mustMention?.length || ctx.mustMention.some((l) => fold(f).includes(fold(l.replace(/ languages$/, "").split(" ").at(-1)!))));
  const fact = facts.find((f) => presentableFact({ fact: f })) ?? facts[0];
  return fact ? { word: w, fact } : null;
}

/** Two everyday words run together ("thighbone", "hitless", "packhorse"): it has nothing to dig up. */
const EVERYDAY_PART_ZIPF = 3.5;
export function isPlainCompound(w: string, zipf: Map<string, number>): boolean {
  for (let i = 3; i <= w.length - 3; i++) {
    if ((zipf.get(w.slice(0, i)) ?? 0) >= EVERYDAY_PART_ZIPF && (zipf.get(w.slice(i)) ?? 0) >= EVERYDAY_PART_ZIPF) return true;
  }
  return false;
}

/** pipeline-design §7: a Curio story word if any candidate is one (its teaser is the fact), else one whose fact the
 * game will show, else any with a sourced fact. Among those with a fact to show, a word people are known to use comes
 * first, then a plain compound ("thighbone"), then a word almost nobody uses. Inside each group the most viewed
 * wins; ties go to the alphabetical first.
 * Fossils the prompt has never used come first, those no other prompt used lately ahead of the rest; only when none
 * of them works does a used one return, the one used longest ago first. */
export function chooseFossil(_c: Candidate, ctx: FossilCtx): DigFossil | null {
  // Only Rare words are fossil material. That already excludes Popular picks.
  const pool = ctx.candidates
    .filter((w) => !ctx.exclude.has(w) && ctx.tiers.get(w) === "rare")
    .sort((a, b) => (ctx.views.get(b) ?? 0) - (ctx.views.get(a) ?? 0) || a.localeCompare(b));
  const rank = (f: DigFossil) => {
    if (f.story) return 0;
    if (!presentableFact(f)) return 4;
    return ctx.zipf && !ctx.zipf.has(f.word) ? 3 : ctx.zipf && isPlainCompound(f.word, ctx.zipf) ? 2 : 1;
  };
  const fresh = pool.filter((w) => !ctx.lastUsed?.has(w)).flatMap((w) => fossilFactFor(w, ctx) ?? []);
  // Sorting is stable, so the most-viewed order survives inside each rank.
  // `reject` compares every typo of a word with every answer, so it runs on the words in order until one passes, not on
  // all of them first (minutes a day on the long "came from" lists).
  const passes = (f: DigFossil) => !ctx.reject?.(f.word);
  const best = fresh.sort((a, b) => Number(ctx.elsewhere?.has(a.word) ?? false) - Number(ctx.elsewhere?.has(b.word) ?? false) || rank(a) - rank(b)).find(passes);
  if (best) return best;
  const used = pool.filter((w) => ctx.lastUsed?.has(w)).sort((a, b) => ctx.lastUsed!.get(a)!.localeCompare(ctx.lastUsed!.get(b)!));
  for (const w of used) { const f = fossilFactFor(w, ctx); if (f && passes(f)) return f; }
  return null;
}

export function toPlainPrompt(
  c: Candidate,
  tiers: Map<string, Tier>,
  fossil: DigFossil,
  aliases: Record<string, number>,
  guard: string[],
  curio: Map<string, { slug: string }>
): DigPromptPlain {
  const core = new Set(c.core);
  const stories: Record<string, string> = {};
  for (const w of c.core) { const s = curio.get(w); if (s) stories[w] = s.slug; }
  return {
    id: c.id, kind: c.kind, text: c.text,
    answers: c.accepted.map((w) => [w, w === fossil.word ? "fossil" : tiers.get(w)!, core.has(w) ? 1 : 0]),
    aliases, guard, fossil, stories,
  };
}
