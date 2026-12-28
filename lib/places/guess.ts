import { editDistance } from "../puzzleGuess";
import type { Place } from "./types";

/** Folds case, accents, punctuation, repeated spaces and a leading "the ". */
export function normalizePlace(s: string): string {
  return s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/['’.]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/^the /, "");
}

const answers = (place: Place) => [place.name, ...place.accept].map(normalizePlace);

export function isCorrectPlace(guess: string, place: Place): boolean {
  const g = normalizePlace(guess);
  return !!g && answers(place).includes(g);
}

/** Within one edit of an answer (two for answers of 8+ letters), and not correct. As on
 * /play, answers under 4 letters get no close calls: one edit away is another name. */
export function isClosePlace(guess: string, place: Place): boolean {
  const g = normalizePlace(guess);
  if (g.length < 3 || isCorrectPlace(guess, place)) return false;
  return answers(place).some((a) => {
    const letters = a.replace(/ /g, "").length;
    return letters >= 4 && editDistance(g, a) <= (letters >= 8 ? 2 : 1);
  });
}
