import { describe, expect, it } from "vitest";
import { fixturePlace } from "./fixtures";
import { PLACES_START, placeForDate } from "./schedule";

const places = ["Alpha", "Bravo", "Charlie"].map((n) => fixturePlace(n));
const at = (date: string) => {
  const { place, number } = placeForDate(places, date);
  return [place.name, number];
};

describe("placeForDate", () => {
  it("starts with the first place on the start date", () => {
    expect(PLACES_START).toBe("2027-01-04");
    expect(at("2027-01-04")).toEqual(["Alpha", 1]);
  });
  it("counts days and wraps the bank", () => {
    expect(at("2027-01-06")).toEqual(["Charlie", 3]);
    expect(at("2027-01-07")).toEqual(["Alpha", 4]);
  });
  it("works before the start date, with the number never below 1", () => {
    expect(at("2027-01-03")).toEqual(["Charlie", 1]);
    expect(at("2027-01-01")).toEqual(["Alpha", 1]);
    expect(at("2026-12-31")).toEqual(["Charlie", 1]);
  });
});
