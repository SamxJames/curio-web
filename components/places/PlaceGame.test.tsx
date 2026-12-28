import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import PlaceGame, { EndScreen, NameTiles } from "./PlaceGame";
import type { Place, PlaceGame as Game } from "@/lib/places/types";

const place: Place = {
  slug: "test",
  name: "Puerto Rico",
  accept: [],
  kind: "an island",
  meaning: "rich port",
  clues: ["Clue one.", "Clue two.", "Clue three."],
  story: ["First paragraph.", "Second paragraph."],
  sources: [{ title: "A source", url: "https://example.org/a" }],
};
const game = (over: Partial<Game> = {}): Game => ({ cluesRevealed: 1, status: "playing", guesses: [], ...over });
const label = (g: Game, name = place.name) =>
  renderToStaticMarkup(<NameTiles name={name} game={g} />).match(/aria-label="([^"]*)"/)![1];

describe("PlaceGame first view", () => {
  const html = renderToStaticMarkup(<PlaceGame place={place} number={12} date="2027-01-15" />);

  it("shows the heading, number, kind and only the first clue", () => {
    expect(html).toContain("Which place is this?");
    expect(html.replaceAll("<!-- -->", "")).toContain("Place #12");
    expect(html.replaceAll("<!-- -->", "")).toContain("The answer is an island.");
    expect(html).toContain("What the name means");
    expect(html).toContain("Clue one.");
    expect(html).not.toContain("Clue two.");
  });

  it("does not give the answer away, and has no em dashes", () => {
    expect(html).not.toContain("Puerto");
    expect(html).not.toContain("rich port");
    expect(html).not.toContain("—");
  });
});

describe("NameTiles", () => {
  it("describes the whole answer in one label, revealing letters per word", () => {
    expect(label(game())).toBe("2 words. Word 1, 6 letters. Word 2, 4 letters.");
    expect(label(game({ cluesRevealed: 3 }))).toBe(
      "2 words. Word 1, 6 letters: P, blank, blank, blank, blank, O. Word 2, 4 letters: R, blank, blank, blank.",
    );
    expect(label(game({ status: "solved" }))).toBe("Puerto Rico");
  });

  it("splits on a hyphen while playing but keeps it at the end", () => {
    expect(label(game(), "Guinea-Bissau")).toContain("2 words.");
    expect(label(game({ status: "failed" }), "Guinea-Bissau")).toBe("Guinea-Bissau");
  });
});

describe("EndScreen", () => {
  const html = renderToStaticMarkup(
    <EndScreen place={place} game={game({ status: "failed" })} copied={false} onShare={() => {}} />,
  ).replaceAll("<!-- -->", "");

  it("runs result, meaning, story, share, tomorrow, sources in that order", () => {
    const order = [
      "This one got away.",
      'aria-label="Puerto Rico"',
      "It means: rich port",
      "First paragraph.",
      "Second paragraph.",
      "Share your result",
      "Tomorrow: another place.",
      "https://example.org/a",
      "https://creativecommons.org/licenses/by-sa/4.0/",
    ].map((s) => html.indexOf(s));
    expect(order).not.toContain(-1);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });
});
