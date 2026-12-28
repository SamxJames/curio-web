import { describe, expect, it } from "vitest";
import { fixturePlace } from "./fixtures";
import { applyGuess, firstFinishDate, newGame, revealClue } from "./game";
import type { PlaceGame } from "./types";

const place = fixturePlace("Reykjavík");
const play = (...guesses: string[]) =>
  guesses.reduce<{ game: PlaceGame; feedback: string | null }>(
    (s, g) => applyGuess(s.game, g, place),
    { game: newGame(), feedback: null }
  );

describe("applyGuess", () => {
  it("starts on clue 1", () => {
    expect(newGame()).toEqual({ cluesRevealed: 1, status: "playing", guesses: [] });
  });
  it("solves on the current clue", () => {
    const r = play("Oslo", "reykjavik");
    expect(r.game).toMatchObject({ status: "solved", cluesRevealed: 2, guesses: [{ text: "Oslo", free: false }] });
    expect(r.feedback).toBeNull();
  });
  it("reveals the next clue on a wrong guess and fails on clue 3", () => {
    expect(play("Oslo")).toMatchObject({ feedback: "wrong", game: { cluesRevealed: 2, status: "playing" } });
    const r = play("Oslo", "Bergen", "Turku");
    expect(r).toMatchObject({ feedback: null, game: { cluesRevealed: 3, status: "failed" } });
    expect(r.game.guesses).toHaveLength(3);
  });
  it("forgives two close guesses, then counts the third", () => {
    const two = play("Reykjavk", "Reykjavi");
    expect(two).toMatchObject({ feedback: "close", game: { cluesRevealed: 1 } });
    expect(two.game.guesses.map((g) => g.free)).toEqual([true, true]);
    const three = applyGuess(two.game, "Reykjavika", place);
    expect(three).toMatchObject({ feedback: "wrong", game: { cluesRevealed: 2 } });
  });
  it("does not charge for a repeat", () => {
    const r = play("São Paulo", "  sao paulo ");
    expect(r.feedback).toBe("repeat");
    expect(r.game).toEqual(play("São Paulo").game);
  });
  it("ignores blank guesses and finished games", () => {
    const g = newGame();
    expect(applyGuess(g, "   ", place)).toEqual({ game: g, feedback: null });
    expect(applyGuess(g, "?!", place)).toEqual({ game: g, feedback: null });
    const done = play("reykjavik").game;
    expect(applyGuess(done, "Oslo", place)).toEqual({ game: done, feedback: null });
  });
  it("cuts saved guesses to 40 characters and still spots the repeat", () => {
    const long = "x".repeat(60);
    expect(play(long).game.guesses[0].text).toHaveLength(40);
    expect(play(long, long).feedback).toBe("repeat");
  });
});

describe("revealClue", () => {
  it("moves on one clue and stops at 3", () => {
    const two = revealClue(newGame());
    expect(two.cluesRevealed).toBe(2);
    const three = revealClue(two);
    expect(three.cluesRevealed).toBe(3);
    expect(revealClue(three)).toEqual(three);
  });
  it("does nothing to a finished game", () => {
    const done = play("reykjavik").game;
    expect(revealClue(done)).toEqual(done);
  });
});

describe("firstFinishDate", () => {
  const done: PlaceGame = { cluesRevealed: 1, status: "solved", guesses: [] };
  it("is the earliest date with a finished game", () => {
    const games = { "2027-01-09": done, "2027-01-04": newGame(), "2027-01-06": { ...done, status: "failed" as const } };
    expect(firstFinishDate({ v: 1, games })).toBe("2027-01-06");
  });
  it("is null with no finished game", () => {
    expect(firstFinishDate({ v: 1, games: { "2027-01-04": newGame() } })).toBeNull();
  });
});
