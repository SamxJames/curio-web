import { describe, expect, it } from "vitest";
import { tierFromZipf } from "../../lib/dig/score";
import { estimatedZipf, tierOf } from "./tiers";

// Real wordfreq values, rounded.
const zipf = new Map([
  ["living", 5.1], ["room", 5.3], ["shirt", 4.5], ["plastic", 4.5], ["bag", 4.7], ["tape", 4.6], ["measure", 4.6], ["cookie", 3.9], ["jar", 3.7],
  ["petri", 2.8], ["dish", 4.2], ["hole", 4.7], ["one", 6.4], ["black", 5.5], ["yoyo", 3.1], ["negroni", 2.1],
]);
const tier = (w: string) => tierFromZipf(estimatedZipf(w, zipf));

describe("phrase tiers", () => {
  it("no longer calls an everyday phrase Rare", () => {
    for (const w of ["T-shirt", "living room", "plastic bag", "tape measure", "hole in one"]) expect(tier(w), w).toBe("familiar");
    for (const w of ["cookie jar", "petri dish"]) expect(tier(w), w).toBe("uncommon");
  });
  it("keeps a phrase with a rare or unknown word Rare, and never makes one Common", () => {
    expect(tier("black guillemot")).toBe("rare");
    expect(tier("living one")).toBe("familiar");
  });
  it("uses the joined spelling when that is the one people write", () => {
    expect(tier("yo-yo")).toBe("familiar");
  });
  it("leaves single words exactly as they were", () => {
    expect(estimatedZipf("negroni", zipf)).toBe(2.1);
    expect(estimatedZipf("scauper", zipf)).toBeUndefined();
    expect(tier("scauper")).toBe("rare");
  });
});

describe("tierOf", () => {
  it("lets a hand-set tier beat the frequency, whatever the spelling of the key", () => {
    const c = { tiers: new Map([["negroni", "common" as const], ["pinacolada", "common" as const]]) };
    expect(tierOf(c, "negroni", zipf)).toBe("common");
    expect(tierOf(c, "piña colada", zipf)).toBe("common");
    expect(tierOf({}, "negroni", zipf)).toBe("rare");
  });
});
