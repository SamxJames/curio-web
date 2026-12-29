import { normalizeKey } from "./normalize";
import { decodeDay, encodeDay } from "./payload";
import type { DigDay, DigPromptPlain } from "./types";

/** Sexually explicit or abuse-related words the general blocklist misses, mostly pornography
 * genres filed as ordinary loanwords. The pipeline never builds with them, and `withholdDay`
 * takes them out of days that were already built. Server and pipeline only: never import this
 * from a client component. Leave out words with an everyday meaning ("oyakodon", "ekiben"). */
export const WITHHELD: ReadonlySet<string> = new Set(
  [
    "ahegao", "bacha bazi", "bakunyuu", "bukkake", "burusera", "comfort woman", "ero kawaii", "eroge", "futanari",
    "harigata", "hentai", "karayuki-san", "khafd", "loli", "lolicon", "maebari", "mamading", "mesugaki", "naizuri",
    "nakadashi", "naked apron", "necrophilia", "netorare", "netorase", "netori", "nukige", "nyotaimori", "omorashi",
    "omutsu", "onahole", "paizuri", "panchira", "pedophilia", "personality excretion", "pornochanchada", "raper",
    "shimaidon", "shimapan", "shota", "shotacon", "taharrush", "tamakeri", "wakamezake",
  ].map(normalizeKey)
);

const withheld = (w: string) => WITHHELD.has(normalizeKey(w));

/** Good, typeable answers to stand in for a withheld fossil, when the prompt accepts them. */
const STAND_INS = ["ikebana", "tsuchinoko", "kodama"];

/** A shown rare answer: a preferred one, else one with a Curio story, else the first single word. */
function standIn(p: DigPromptPlain): number {
  const ok = p.answers.flatMap(([w, tier, core], i) => (core === 1 && tier === "rare" && /^[a-z]+$/.test(w) ? [i] : []));
  return (
    ok.find((i) => STAND_INS.includes(p.answers[i][0])) ?? ok.find((i) => p.stories[p.answers[i][0]]) ?? ok[0] ?? -1
  );
}

function withholdPrompt(p: DigPromptPlain): DigPromptPlain {
  const badFossil = withheld(p.fossil.word);
  if (!badFossil && !p.answers.some(([w]) => withheld(w))) return p;
  const remap = new Map<number, number>();
  const answers = p.answers.filter(([w], i) => {
    if (withheld(w)) return false;
    remap.set(i, remap.size);
    return true;
  });
  const aliases = Object.fromEntries(
    Object.entries(p.aliases).flatMap(([k, i]) => (remap.has(i) ? [[k, remap.get(i)!]] : []))
  );
  const stories = Object.fromEntries(Object.entries(p.stories).filter(([w]) => !withheld(w)));
  const out: DigPromptPlain = { ...p, answers, aliases, stories };
  if (!badFossil) return out;
  const i = standIn(out);
  if (i < 0) return { ...out, fossil: { word: "", fact: "" } };
  const word = answers[i][0];
  out.answers = answers.map((a, n) => (n === i ? [word, "fossil", 1] : a));
  // No fact: the screen links to the word's Wiktionary etymology instead (lib/dig/fact.ts).
  out.fossil = { word, fact: "", ...(stories[word] ? { story: stories[word] } : {}) };
  return out;
}

/** The day without withheld words. Built days are frozen in Redis, so this runs on every read. */
export function withholdDay(day: DigDay): DigDay {
  const plain = decodeDay(day);
  const prompts = plain.prompts.map(withholdPrompt);
  return prompts.every((p, i) => p === plain.prompts[i]) ? day : { ...day, prompts: encodeDay({ ...plain, prompts }).prompts };
}
