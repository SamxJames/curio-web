import type { TrafficSource } from "../traffic";

/** One place in the daily place-name game (issue #33). Client-safe: types only. */
export type Place = {
  slug: string;
  /** The answer as shown when the game ends, e.g. "Reykjavík". */
  name: string;
  /** Other spellings and names that also count as right. Accents and case are folded already. */
  accept: string[];
  /** Shown from the start, e.g. "a capital city". */
  kind: string;
  /** What the name means, in a few words. Shown with the answer. */
  meaning: string;
  /** Clue 1 is what the name means, 2 the story behind it, 3 where it is. Never contain an accepted answer. */
  clues: [string, string, string];
  /** The story shown when the game ends, one string per paragraph. */
  story: string[];
  sources: { title: string; url: string }[];
};

export type PlaceGame = {
  cluesRevealed: 1 | 2 | 3;
  status: "playing" | "solved" | "failed";
  /** Wrong guesses in order. free = a near miss that did not cost a clue. */
  guesses: { text: string; free: boolean }[];
};

/** localStorage key curio:places. games is keyed by UTC date. */
export type PlaceStore = {
  v: 1;
  games: Record<string, PlaceGame>;
  /** This browser's one `return` event has been sent. */
  returned?: true;
};

/** Everything POST /api/places/event accepts. */
export type PlacesEvent =
  /** The page opened. Includes bots, so never part of the gate. */
  | { kind: "view"; date: string; source: TrafficSource }
  /** First guess or clue request of the day. */
  | { kind: "play"; date: string }
  /** clues = the clue it was solved on, 0 when it was not solved. isNew = this browser's first finish ever. */
  | { kind: "finish"; date: string; clues: 0 | 1 | 2 | 3; source: TrafficSource; isNew?: true }
  /** Once per browser: played on a day after its first finish. */
  | { kind: "return"; date: string; first: string }
  | { kind: "share"; date: string };
