import type { Place } from "./types";

/** Small fixture places for tests only; the real bank is places.ts. */
export const fixturePlace = (name: string, accept: string[] = []): Place => ({
  slug: name.toLowerCase().replace(/\W+/g, "-"),
  name,
  accept,
  kind: "a town",
  meaning: "a fixture",
  clues: ["one", "two", "three"],
  story: ["Story."],
  sources: [],
});
