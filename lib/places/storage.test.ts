import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parsePlaceStore, withPlaceGame } from "./storage";
import type { PlaceGame, PlaceStore } from "./types";

const game: PlaceGame = { cluesRevealed: 2, status: "playing", guesses: [{ text: "Oslo", free: false }] };
const raw = (games: object, extra: object = {}) => JSON.stringify({ v: 1, games, ...extra });

describe("parsePlaceStore", () => {
  it("returns an empty store for nothing, junk or another version", () => {
    for (const bad of [null, "", "{", "null", "5", '{"v":2,"games":{}}', '{"v":1,"games":[]}']) {
      expect(parsePlaceStore(bad)).toEqual({ v: 1, games: {} });
    }
  });

  it("keeps a good game and the returned flag", () => {
    expect(parsePlaceStore(raw({ "2027-01-04": game }, { returned: true }))).toEqual({
      v: 1,
      games: { "2027-01-04": game },
      returned: true,
    });
  });

  it("drops bad dates and bad games, keeping the rest", () => {
    const s = parsePlaceStore(
      raw({
        nope: game,
        "2027-01-01": null,
        "2027-01-02": { ...game, cluesRevealed: 4 },
        "2027-01-03": { ...game, status: "won" },
        "2027-01-05": { ...game, guesses: [{ text: 1, free: false }] },
        "2027-01-06": game,
      }, { returned: "yes" }),
    );
    expect(Object.keys(s.games)).toEqual(["2027-01-06"]);
    expect(s).not.toHaveProperty("returned");
  });
});

describe("withPlaceGame", () => {
  it("adds without touching the original, and caps the history", () => {
    let s: PlaceStore = { v: 1, games: {} };
    const first = s;
    for (let i = 0; i < 401; i++) {
      s = withPlaceGame(s, new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10), game);
    }
    expect(first.games).toEqual({});
    expect(Object.keys(s.games)).toHaveLength(400);
    expect(s.games["2027-01-01"]).toBeUndefined();
  });
});

describe("browser store", () => {
  const values = new Map<string, string>();
  let blocked = false;
  beforeEach(() => {
    values.clear();
    blocked = false;
    vi.resetModules();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (k: string) => {
          if (blocked) throw new Error("blocked");
          return values.get(k) ?? null;
        },
        setItem: (k: string, v: string) => {
          if (blocked) throw new Error("blocked");
          values.set(k, v);
        },
      },
      addEventListener: () => {},
      removeEventListener: () => {},
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("saves under curio:places and marks the return", async () => {
    const { savePlaceGame, markReturned, readPlaceStore } = await import("./storage");
    savePlaceGame("2027-01-04", game);
    markReturned();
    expect(JSON.parse(values.get("curio:places")!)).toEqual({ v: 1, games: { "2027-01-04": game }, returned: true });
    expect(readPlaceStore().returned).toBe(true);
  });

  it("stays playable in memory when storage is blocked", async () => {
    blocked = true;
    const { savePlaceGame, readPlaceStore } = await import("./storage");
    savePlaceGame("2027-01-04", game);
    expect(readPlaceStore().games["2027-01-04"]).toEqual(game);
  });
});
