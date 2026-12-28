import { describe, expect, it } from "vitest";
import { fixturePlace } from "./fixtures";
import { isClosePlace, isCorrectPlace, normalizePlace } from "./guess";

const reykjavik = fixturePlace("Reykjavík");
const hague = fixturePlace("The Hague", ["Den Haag", "'s-Gravenhage"]);
const stratford = fixturePlace("Stratford-upon-Avon");
const bath = fixturePlace("Bath");
const york = fixturePlace("York");

describe("normalizePlace", () => {
  it("folds case, accents, punctuation, spaces and a leading the", () => {
    expect(normalizePlace("  The   HAGUE! ")).toBe("hague");
    expect(normalizePlace("São Paulo")).toBe("sao paulo");
    expect(normalizePlace("Stratford-upon-Avon")).toBe("stratford upon avon");
    expect(normalizePlace("St. John's")).toBe("st johns");
    expect(normalizePlace("Washington, D.C.")).toBe("washington dc");
    expect(normalizePlace("?!")).toBe("");
  });
  it("keeps 'the' inside a name", () => {
    expect(normalizePlace("Theale")).toBe("theale");
  });
});

describe("isCorrectPlace", () => {
  it("accepts the name and every alternative", () => {
    expect(isCorrectPlace("reykjavik", reykjavik)).toBe(true);
    expect(isCorrectPlace("hague", hague)).toBe(true);
    expect(isCorrectPlace("den haag", hague)).toBe(true);
    expect(isCorrectPlace("s gravenhage", hague)).toBe(true);
    expect(isCorrectPlace("stratford upon avon", stratford)).toBe(true);
  });
  it("does not fold plurals or UK/US spellings", () => {
    expect(isCorrectPlace("Baths", bath)).toBe(false);
    expect(isCorrectPlace("Harbor Town", fixturePlace("Harbour Town"))).toBe(false);
  });
  it("rejects blank guesses", () => {
    expect(isCorrectPlace("  ", reykjavik)).toBe(false);
  });
});

describe("isClosePlace", () => {
  it("allows one edit, including a swap", () => {
    expect(isClosePlace("Yrok", york)).toBe(true);
    expect(isClosePlace("Yorke", york)).toBe(true);
    expect(isClosePlace("Yorkes", york)).toBe(false);
  });
  it("allows two edits from 8 letters", () => {
    expect(isClosePlace("Rekjavic", reykjavik)).toBe(true);
    expect(isClosePlace("Rekjav", reykjavik)).toBe(false);
  });
  it("checks alternatives too", () => {
    expect(isClosePlace("Den Hag", hague)).toBe(true);
  });
  it("is never true for a correct guess, a blank one or a very short answer", () => {
    expect(isClosePlace("York", york)).toBe(false);
    expect(isClosePlace("", york)).toBe(false);
    expect(isClosePlace("Aye", fixturePlace("Rye"))).toBe(false);
  });
});
