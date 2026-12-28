import { DAY_MS, dayKey, dayStart } from "../day";
import { isDateKey } from "../dig/clock";
import { isTrafficSource } from "../traffic";
import type { PlacesEvent } from "./types";

export const placesKeys = {
  day: (date: string) => `curio:places:day:${date}`,
  cohort: (first: string) => `curio:places:cohort:${first}`,
  rate: (who: string, window: string) => `curio:places:rate:${who}:${window}`,
};

const MAX_RETURN_DAYS = 60;

/** The only gate between a public request body and a Redis field name. `date` may be
 * yesterday, because a game can cross midnight. */
export function parsePlacesEvent(body: unknown, today: string): PlacesEvent | null {
  if (typeof body !== "object" || body === null) return null;
  const b = body as Record<string, unknown>;
  const yesterday = dayKey(new Date(dayStart(today).getTime() - DAY_MS));
  const date = b.date;
  if (typeof date !== "string" || (date !== today && date !== yesterday)) return null;
  const { source, clues, first } = b;

  switch (b.kind) {
    case "play":
    case "share":
      return { kind: b.kind, date };
    case "view":
      return isTrafficSource(source) ? { kind: "view", date, source } : null;
    case "finish": {
      if (!isTrafficSource(source)) return null;
      if (clues !== 0 && clues !== 1 && clues !== 2 && clues !== 3) return null;
      return { kind: "finish", date, clues, source, ...(b.isNew === true ? { isNew: true as const } : {}) };
    }
    case "return": {
      if (typeof first !== "string" || !isDateKey(first) || first >= date) return null;
      if (dayStart(date).getTime() - dayStart(first).getTime() > MAX_RETURN_DAYS * DAY_MS) return null;
      return { kind: "return", date, first };
    }
    default:
      return null;
  }
}

/** Every counter an event adds one to. */
export function placesIncrs(ev: PlacesEvent): [key: string, field: string][] {
  const day = placesKeys.day(ev.date);
  switch (ev.kind) {
    case "view":
      return [[day, `view:${ev.source}`]];
    case "play":
    case "share":
      return [[day, ev.kind]];
    case "finish": {
      const out: [string, string][] = [[day, "finish"], [day, `solved:${ev.clues}`]];
      if (ev.isNew) out.push([day, "finish:new"], [day, `finish:new:${ev.source}`]);
      return out;
    }
    case "return":
      return [[day, "return"], [placesKeys.cohort(ev.first), "returned"]];
  }
}

export const PLACES_RATE_LIMITS = { perMinute: 30, finishPerDay: 10 } as const;

/** True when a sender's counts (after this event) go over a limit. */
export function overPlacesLimit(kind: PlacesEvent["kind"], minuteCount: number, dayCount: number | null): boolean {
  if (minuteCount > PLACES_RATE_LIMITS.perMinute) return true;
  return kind === "finish" && (dayCount ?? 0) > PLACES_RATE_LIMITS.finishPerDay;
}
