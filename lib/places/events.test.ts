import { describe, expect, it } from "vitest";
import { overPlacesLimit, parsePlacesEvent, placesIncrs, placesKeys } from "./events";

const today = "2027-01-10";
const parse = (body: unknown) => parsePlacesEvent(body, today);

describe("parsePlacesEvent", () => {
  it("accepts each kind, for today or yesterday, keeping known fields only", () => {
    expect(parse({ kind: "view", date: today, source: "reddit", extra: 1 })).toEqual({ kind: "view", date: today, source: "reddit" });
    expect(parse({ kind: "play", date: "2027-01-09" })).toEqual({ kind: "play", date: "2027-01-09" });
    expect(parse({ kind: "share", date: today })).toEqual({ kind: "share", date: today });
    expect(parse({ kind: "finish", date: today, clues: 0, source: "hn" })).toEqual({ kind: "finish", date: today, clues: 0, source: "hn" });
    expect(parse({ kind: "finish", date: today, clues: 3, source: "direct", isNew: true })).toMatchObject({ isNew: true });
    expect(parse({ kind: "return", date: today, first: "2027-01-09" })).toEqual({ kind: "return", date: today, first: "2027-01-09" });
  });
  it("rejects junk", () => {
    for (const body of [
      null,
      "play",
      [],
      { kind: "nope", date: today },
      { kind: "play" },
      { kind: "play", date: "2027-01-08" },
      { kind: "play", date: "2027-01-11" },
      { kind: "view", date: today, source: "evil" },
      { kind: "finish", date: today, clues: 4, source: "hn" },
      { kind: "finish", date: today, clues: "1", source: "hn" },
      { kind: "finish", date: today, clues: 1 },
    ]) {
      expect(parse(body)).toBeNull();
    }
  });
  it("needs a first date that is real, earlier and at most 60 days back", () => {
    const ret = (first: unknown) => parse({ kind: "return", date: today, first });
    expect(ret("2026-11-11")).not.toBeNull();
    for (const first of ["2026-11-10", today, "2027-01-11", "2027-01-32", "x", 5, undefined]) expect(ret(first)).toBeNull();
  });
});

describe("placesIncrs", () => {
  const day = placesKeys.day(today);
  it("names the keys", () => {
    expect(day).toBe("curio:places:day:2027-01-10");
    expect(placesKeys.cohort(today)).toBe("curio:places:cohort:2027-01-10");
  });
  it("counts views by source, plays and shares", () => {
    expect(placesIncrs({ kind: "view", date: today, source: "rss" })).toEqual([[day, "view:rss"]]);
    expect(placesIncrs({ kind: "play", date: today })).toEqual([[day, "play"]]);
    expect(placesIncrs({ kind: "share", date: today })).toEqual([[day, "share"]]);
  });
  it("counts finishes, and new finishers by source", () => {
    expect(placesIncrs({ kind: "finish", date: today, clues: 0, source: "hn" })).toEqual([[day, "finish"], [day, "solved:0"]]);
    expect(placesIncrs({ kind: "finish", date: today, clues: 2, source: "hn", isNew: true })).toEqual([
      [day, "finish"], [day, "solved:2"], [day, "finish:new"], [day, "finish:new:hn"],
    ]);
  });
  it("counts a return on the day and on the first-play cohort", () => {
    expect(placesIncrs({ kind: "return", date: today, first: "2027-01-05" })).toEqual([
      [day, "return"], ["curio:places:cohort:2027-01-05", "returned"],
    ]);
  });
});

describe("overPlacesLimit", () => {
  it("allows 30 events a minute and 10 finishes a day", () => {
    expect(overPlacesLimit("play", 30, null)).toBe(false);
    expect(overPlacesLimit("play", 31, null)).toBe(true);
    expect(overPlacesLimit("finish", 1, 10)).toBe(false);
    expect(overPlacesLimit("finish", 1, 11)).toBe(true);
    expect(overPlacesLimit("share", 1, 11)).toBe(false);
  });
});
