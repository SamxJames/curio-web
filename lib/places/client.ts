"use client";

import { buildPuzzleResultGrid } from "../puzzleGuess";
import type { TrafficSource } from "../traffic";
import { getArrivalSource } from "../trafficClient";
import { firstFinishDate } from "./game";
import type { PlaceGame, PlacesEvent, PlaceStore } from "./types";

/** Browser side of /api/places/event: fire-and-forget. Analytics never throws into the game. */
export function sendPlacesEvent(ev: PlacesEvent): void {
  try {
    void fetch("/api/places/event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(ev),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // best-effort only
  }
}

const VIEWED = "curio:places:viewed"; // sessionStorage: one view per tab session

/** Deferred a tick so TrafficBeacon (a sibling effect) records the arrival source first. */
export function sendViewOnce(date: string): void {
  try {
    if (window.sessionStorage.getItem(VIEWED)) return;
    window.sessionStorage.setItem(VIEWED, "1");
    window.setTimeout(() => sendPlacesEvent({ kind: "view", date, source: getArrivalSource() }), 0);
  } catch {
    // private mode: better to under-count
  }
}

/** What one guess or clue request counts. `before` is the store as it was before the action,
 * `after` today's game once it is applied. `returned` means this browser's one return event is
 * in the list and must be remembered. */
export function actionEvents(
  before: PlaceStore,
  date: string,
  after: PlaceGame,
  source: TrafficSource,
): { events: PlacesEvent[]; returned: boolean } {
  const previous = before.games[date];
  const first = firstFinishDate(before);
  const events: PlacesEvent[] = [];
  let returned = false;
  if (!previous) events.push({ kind: "play", date });
  if (!before.returned && first !== null && first < date) {
    events.push({ kind: "return", date, first });
    returned = true;
  }
  if (after.status !== "playing" && (!previous || previous.status === "playing")) {
    const clues = after.status === "solved" ? after.cluesRevealed : 0;
    events.push({ kind: "finish", date, clues, source, ...(first === null ? { isNew: true as const } : {}) });
  }
  return { events, returned };
}

/** Never carries the place's name: it takes only the number and the clue it was solved on. */
export function buildPlaceShareText(number: number, cluesUsedToSolve: 1 | 2 | 3 | null, host: string): string {
  return `Which place is this? #${number}\n${buildPuzzleResultGrid(cluesUsedToSolve)}\nhttps://${host}/places?utm_source=share`;
}

/** A tab left open overnight gets the new place, unless that would throw away a part-played game. */
export function shouldReload(date: string, today: string, game: PlaceGame | undefined): boolean {
  return today !== date && game?.status !== "playing";
}
