import { MAX_FREE_CLOSE_GUESSES } from "../puzzleGuess";
import { isClosePlace, isCorrectPlace, normalizePlace } from "./guess";
import type { Place, PlaceGame, PlaceStore } from "./types";

const MAX_SAVED_GUESS_LENGTH = 40;

export type PlaceFeedback = "wrong" | "close" | "repeat" | null;

export const newGame = (): PlaceGame => ({ cluesRevealed: 1, status: "playing", guesses: [] });

export function revealClue(game: PlaceGame): PlaceGame {
  if (game.status !== "playing" || game.cluesRevealed >= 3) return game;
  return { ...game, cluesRevealed: (game.cluesRevealed + 1) as 2 | 3 };
}

/** The rules of components/PuzzleGame.tsx. */
export function applyGuess(game: PlaceGame, guess: string, place: Place): { game: PlaceGame; feedback: PlaceFeedback } {
  if (game.status !== "playing" || !normalizePlace(guess)) return { game, feedback: null };
  if (isCorrectPlace(guess, place)) return { game: { ...game, status: "solved" }, feedback: null };

  const saved = (s: string) => s.trim().slice(0, MAX_SAVED_GUESS_LENGTH);
  const text = saved(guess);
  const key = normalizePlace(text);
  if (game.guesses.some((g) => normalizePlace(g.text) === key)) return { game, feedback: "repeat" };

  const freeUsed = game.guesses.filter((g) => g.free).length;
  const free = freeUsed < MAX_FREE_CLOSE_GUESSES && isClosePlace(guess, place);
  const next: PlaceGame = { ...game, guesses: [...game.guesses, { text, free }] };
  if (free) return { game: next, feedback: "close" };
  if (game.cluesRevealed >= 3) return { game: { ...next, status: "failed" }, feedback: null };
  return { game: revealClue(next), feedback: "wrong" };
}

/** The earliest date with a finished game, or null. */
export function firstFinishDate(store: PlaceStore): string | null {
  const done = Object.keys(store.games).filter((d) => store.games[d].status !== "playing");
  return done.sort()[0] ?? null;
}
