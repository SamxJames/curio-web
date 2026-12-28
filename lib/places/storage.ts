"use client";

import { useSyncExternalStore } from "react";
import type { PlaceGame, PlaceStore } from "./types";

/** localStorage key curio:places, version 1. No account sync. */
const KEY = "curio:places";
const MAX_GAMES = 400;
const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

const empty = (): PlaceStore => ({ v: 1, games: {} });

/** One game entry, or null when any field is wrong. */
function parseGame(v: unknown): PlaceGame | null {
  if (typeof v !== "object" || v === null) return null;
  const { cluesRevealed, status, guesses } = v as Record<string, unknown>;
  if (cluesRevealed !== 1 && cluesRevealed !== 2 && cluesRevealed !== 3) return null;
  if (status !== "playing" && status !== "solved" && status !== "failed") return null;
  if (!Array.isArray(guesses)) return null;
  if (!guesses.every((g) => typeof g?.text === "string" && typeof g?.free === "boolean")) return null;
  return { cluesRevealed, status, guesses: guesses as PlaceGame["guesses"] };
}

export function parsePlaceStore(raw: string | null): PlaceStore {
  if (!raw) return empty();
  try {
    const s = JSON.parse(raw) as Partial<PlaceStore>;
    if (s?.v !== 1 || typeof s.games !== "object" || !s.games || Array.isArray(s.games)) return empty();
    const games: Record<string, PlaceGame> = {};
    for (const [date, entry] of Object.entries(s.games)) {
      if (!DATE_KEY.test(date)) continue;
      const game = parseGame(entry);
      if (game) games[date] = game;
    }
    return { v: 1, games, ...(s.returned === true ? { returned: true as const } : {}) };
  } catch {
    return empty();
  }
}

export function withPlaceGame(store: PlaceStore, date: string, game: PlaceGame): PlaceStore {
  const games = { ...store.games, [date]: game };
  const dates = Object.keys(games).sort();
  for (const d of dates.slice(0, Math.max(0, dates.length - MAX_GAMES))) delete games[d];
  return { ...store, games };
}

const listeners = new Set<() => void>();
let cache: { raw: string | null; value: PlaceStore } | null = null;
/** This session's copy when localStorage refuses a write (full, or blocked). It wins over storage
 * until a write succeeds again or another tab changes the stored value. */
let memory: PlaceStore | null = null;
const SERVER_STORE = empty();

export function readPlaceStore(): PlaceStore {
  if (typeof window === "undefined") return SERVER_STORE;
  if (memory) return memory;
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    // blocked: reads fall back to an empty store
  }
  if (cache && cache.raw === raw) return cache.value;
  cache = { raw, value: parsePlaceStore(raw) };
  return cache.value;
}

function notify() {
  listeners.forEach((l) => l());
}

function writeStore(store: PlaceStore) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(store));
    memory = null;
  } catch {
    memory = store;
  }
  cache = null;
  notify();
}

function onStorage(e: StorageEvent) {
  if (e.key !== null && e.key !== KEY) return;
  memory = null;
  cache = null;
  notify();
}

function subscribe(listener: () => void): () => void {
  if (listeners.size === 0 && typeof window !== "undefined") window.addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && typeof window !== "undefined") window.removeEventListener("storage", onStorage);
  };
}

export function usePlaceStore(): PlaceStore {
  return useSyncExternalStore(subscribe, readPlaceStore, () => SERVER_STORE);
}

export function savePlaceGame(date: string, game: PlaceGame) {
  writeStore(withPlaceGame(readPlaceStore(), date, game));
}

export function markReturned() {
  writeStore({ ...readPlaceStore(), returned: true });
}
