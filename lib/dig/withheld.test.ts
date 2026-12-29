import { afterEach, describe, expect, it, vi } from "vitest";
import { buildLookup, checkGuess } from "./match";
import { decodeDay, encodeDay } from "./payload";
import type { DigDayPlain, DigPromptPlain } from "./types";
import { withholdDay } from "./withheld";

const get = vi.hoisted(() => vi.fn());
vi.mock("@upstash/redis", () => ({ Redis: class { get = get; } }));

const prompt = (over: Partial<DigPromptPlain> = {}): DigPromptPlain => ({
  id: "origin:japanese", kind: "origin", text: "Name a word that came to English from Japanese",
  answers: [["sushi", "common", 1], ["eroge", "rare", 1], ["Edo", "rare", 1], ["kodama", "rare", 1], ["nukige", "fossil", 1], ["oyakodon", "rare", 1]],
  aliases: { eroges: 1, kodamas: 3, nukiges: 4 }, guard: [], stories: {},
  fossil: { word: "nukige", fact: "From Japanese" }, ...over,
});
const day = (...prompts: DigPromptPlain[]): DigDayPlain => ({ v: 1, date: "2026-12-11", rejSample: 1, prompts });

afterEach(() => vi.unstubAllEnvs());

describe("withholdDay", () => {
  it("returns a clean day untouched", () => {
    const clean = encodeDay(day(prompt({ answers: [["sushi", "common", 1], ["kodama", "fossil", 1]], aliases: {}, fossil: { word: "kodama", fact: "x" } })));
    expect(withholdDay(clean)).toBe(clean);
  });
  it("removes withheld words, keeps aliases pointing at the right answer, and stands in a new fossil", () => {
    const [p] = decodeDay(withholdDay(encodeDay(day(prompt())))).prompts;
    expect(p.answers).toEqual([["sushi", "common", 1], ["Edo", "rare", 1], ["kodama", "fossil", 1], ["oyakodon", "rare", 1]]);
    expect(p.fossil).toEqual({ word: "kodama", fact: "" });
    expect(checkGuess(buildLookup(p), "kodamas")).toEqual({ kind: "match", index: 2 });
    expect(checkGuess(buildLookup(p), "nukige").kind).toBe("miss");
  });
  it("keeps a fossil that is fine", () => {
    const [p] = decodeDay(withholdDay(encodeDay(day(prompt({ fossil: { word: "kodama", fact: "x" } }))))).prompts;
    expect(p.fossil.word).toBe("kodama");
    expect(p.answers.map((a) => a[0])).not.toContain("eroge");
  });
});

it("readDay applies it to days read from Redis", async () => {
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("DIG_REDIS_REST_URL", "https://dig.invalid");
  vi.stubEnv("DIG_REDIS_REST_TOKEN", "dummy-token");
  get.mockResolvedValue(encodeDay(day(prompt())));
  const { readDay } = await import("./server");
  expect(decodeDay((await readDay("2026-12-11"))!).prompts[0].fossil.word).toBe("kodama");
});
