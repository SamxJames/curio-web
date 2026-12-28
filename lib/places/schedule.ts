import { DAY_MS, dayStart } from "../day";
import type { Place } from "./types";

export const PLACES_START = "2027-01-04";

/** Client-safe: the bank is passed in, never imported. */
export function placeForDate(places: Place[], date: string): { place: Place; number: number } {
  const days = Math.round((dayStart(date).getTime() - dayStart(PLACES_START).getTime()) / DAY_MS);
  const index = ((days % places.length) + places.length) % places.length;
  return { place: places[index], number: Math.max(1, days + 1) };
}
