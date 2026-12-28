import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { actionEvents, buildPlaceShareText, sendPlacesEvent, sendViewOnce, shouldReload } from "./client";
import type { PlaceGame, PlaceStore } from "./types";

const playing: PlaceGame = { cluesRevealed: 2, status: "playing", guesses: [] };
const solved: PlaceGame = { cluesRevealed: 2, status: "solved", guesses: [] };
const failed: PlaceGame = { cluesRevealed: 3, status: "failed", guesses: [] };
const store = (games: Record<string, PlaceGame> = {}, returned?: true): PlaceStore => ({
  v: 1,
  games,
  ...(returned ? { returned } : {}),
});
const D = "2027-01-06";

describe("actionEvents", () => {
  it("sends play on the first action of a day only", () => {
    expect(actionEvents(store(), D, playing, "direct")).toEqual({ events: [{ kind: "play", date: D }], returned: false });
    expect(actionEvents(store({ [D]: playing }), D, playing, "direct").events).toEqual([]);
  });

  it("sends a new finish with the clue it was solved on", () => {
    expect(actionEvents(store({ [D]: playing }), D, solved, "reddit").events).toEqual([
      { kind: "finish", date: D, clues: 2, source: "reddit", isNew: true },
    ]);
  });

  it("sends clues 0 for a fail, without isNew after an earlier finish", () => {
    const before = store({ "2027-01-04": solved, [D]: playing }, true);
    expect(actionEvents(before, D, failed, "direct").events).toEqual([{ kind: "finish", date: D, clues: 0, source: "direct" }]);
  });

  it("does not send finish again for a finished game", () => {
    expect(actionEvents(store({ [D]: solved }), D, solved, "direct").events).toEqual([]);
  });

  it("sends return once, on a day after the first finish", () => {
    const before = store({ "2027-01-04": failed });
    expect(actionEvents(before, D, playing, "direct")).toEqual({
      events: [{ kind: "play", date: D }, { kind: "return", date: D, first: "2027-01-04" }],
      returned: true,
    });
    const after = actionEvents(store({ "2027-01-04": failed }, true), D, playing, "direct");
    expect(after).toEqual({ events: [{ kind: "play", date: D }], returned: false });
  });

  it("does not count an earlier unfinished day, or the same day, as a return", () => {
    expect(actionEvents(store({ "2027-01-04": playing }), D, playing, "direct").returned).toBe(false);
    expect(actionEvents(store({ [D]: playing }), D, solved, "direct").returned).toBe(false);
  });
});

describe("buildPlaceShareText", () => {
  it("has the number, the grid and a full tagged link", () => {
    expect(buildPlaceShareText(12, 2, "example.test")).toBe(
      "Which place is this? #12\n⬜🟫⬜\nhttps://example.test/places?utm_source=share",
    );
    expect(buildPlaceShareText(1, null, "example.test")).toContain("⬛⬛⬛");
  });
});

describe("shouldReload", () => {
  it("reloads on a new day unless a game is part-played", () => {
    expect(shouldReload(D, D, undefined)).toBe(false);
    expect(shouldReload(D, "2027-01-07", undefined)).toBe(true);
    expect(shouldReload(D, "2027-01-07", solved)).toBe(true);
    expect(shouldReload(D, "2027-01-07", playing)).toBe(false);
  });
});

describe("senders", () => {
  const fetchMock = vi.fn();
  const session = new Map<string, string>();
  beforeEach(() => {
    session.clear();
    fetchMock.mockReset().mockResolvedValue(new Response(null, { status: 204 }));
    vi.useFakeTimers();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal("window", {
      setTimeout,
      sessionStorage: {
        getItem: (k: string) => session.get(k) ?? null,
        setItem: (k: string, v: string) => void session.set(k, v),
      },
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("posts an event and never throws", () => {
    sendPlacesEvent({ kind: "share", date: D });
    expect(fetchMock).toHaveBeenCalledWith("/api/places/event", expect.objectContaining({ method: "POST", keepalive: true }));
    fetchMock.mockImplementation(() => {
      throw new Error("offline");
    });
    expect(() => sendPlacesEvent({ kind: "share", date: D })).not.toThrow();
  });

  it("sends view once per tab session, after the arrival source is recorded", () => {
    sendViewOnce(D);
    sendViewOnce(D);
    session.set("curio:arrivalSource", "reddit");
    vi.runAllTimers();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ kind: "view", date: D, source: "reddit" });
  });
});
