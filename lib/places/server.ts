import { createHash } from "node:crypto";
import { overPlacesLimit, placesIncrs, placesKeys } from "./events";
import type { PlacesEvent } from "./types";

/** Server-only. Writes happen in production only (local dev can share production's
 * Upstash), and every function checks that before it touches a client. */

const writesRedis = () => process.env.VERCEL_ENV === "production";
/** Loaded lazily, so importing this module never constructs the shared client. */
const client = async () => (await import("../redis")).redis;

const DATA_TTL = 180 * 24 * 60 * 60;

export async function recordPlacesEvent(ev: PlacesEvent): Promise<void> {
  if (!writesRedis()) return;
  const r = await client();
  if (!r) return;
  const p = r.pipeline();
  const incrs = placesIncrs(ev);
  for (const [key, field] of incrs) p.hincrby(key, field, 1);
  for (const key of new Set(incrs.map(([k]) => k))) p.expire(key, DATA_TTL);
  await p.exec();
}

/** Counts this event against its sender and says whether it is over the limit. The sender
 * is a hash of the address and the day, never the address itself, and the counters expire
 * within two days. A Redis failure lets the event through. */
export async function isPlacesRateLimited(ip: string | null, ev: PlacesEvent, today: string, now: Date = new Date()): Promise<boolean> {
  if (!ip || !writesRedis()) return false;
  try {
    const r = await client();
    if (!r) return false;
    const who = createHash("sha256").update(`${ip}|${today}`).digest("hex").slice(0, 16);
    const minuteKey = placesKeys.rate(who, `m${Math.floor(now.getTime() / 60_000)}`);
    const daily = ev.kind === "finish";
    const dayKey = placesKeys.rate(who, `d${today}:finish`);
    const p = r.pipeline();
    p.incr(minuteKey);
    p.expire(minuteKey, 120);
    if (daily) {
      p.incr(dayKey);
      p.expire(dayKey, 2 * 86_400);
    }
    const res = (await p.exec()) as unknown[];
    return overPlacesLimit(ev.kind, Number(res[0]) || 0, daily ? Number(res[2]) || 0 : null);
  } catch {
    return false;
  }
}
