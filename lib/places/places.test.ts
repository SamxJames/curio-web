import { describe, expect, it } from "vitest";
import { PLACES } from "./places";

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

describe("PLACES", () => {
  it("holds 30 places with unique slugs", () => {
    expect(PLACES).toHaveLength(30);
    expect(new Set(PLACES.map((p) => p.slug)).size).toBe(30);
  });

  it.each(PLACES.map((p) => [p.name, p] as const))("%s is complete and gives nothing away", (_, p) => {
    expect(p.clues).toHaveLength(3);
    for (const shown of [p.kind, ...p.clues]) {
      for (const answer of [p.name, ...p.accept]) {
        expect(` ${fold(shown)} `).not.toContain(` ${fold(answer)} `);
      }
    }
    const words = p.story.join(" ").split(/\s+/).length;
    expect(words).toBeGreaterThanOrEqual(40);
    expect(words).toBeLessThanOrEqual(120);
    expect(p.meaning.trim()).not.toBe("");
    expect(p.sources.length).toBeGreaterThanOrEqual(2);
    for (const s of p.sources) expect(s.url).toMatch(/^https:\/\//);
    expect(JSON.stringify(p)).not.toMatch(/—/);
  });
});
