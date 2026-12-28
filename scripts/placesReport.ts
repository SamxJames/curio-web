// Prints the place-name test's gate numbers (issue #33) from the day it was posted.
// Read-only: HGETALL only, never a write. Needs UPSTASH_REDIS_REST_URL/TOKEN in
// .env.local. Prints counts only; no personal data exists here.
// Usage: npm run places:report -- <posted date, YYYY-MM-DD>
import { dayKey } from "../lib/day";
import { isDateKey } from "../lib/dig/clock";
import { placesKeys } from "../lib/places/events";
import { formatPlacesReport, gateDates } from "../lib/places/gate";
import { redis } from "../lib/redis";

const start = process.argv[2] ?? "";
if (!isDateKey(start)) {
  console.error("Usage: npm run places:report -- <posted date, YYYY-MM-DD>");
  process.exit(1);
}

// No top-level await: tsx runs this repo's scripts as CommonJS.
async function main() {
  if (!redis) {
    console.error("Upstash isn't configured (UPSTASH_REDIS_REST_URL/TOKEN missing from .env.local).");
    process.exit(1);
  }
  const dates = gateDates(start);
  const p = redis.pipeline();
  for (const d of dates) p.hgetall(placesKeys.day(d));
  for (const d of dates) p.hgetall(placesKeys.cohort(d));
  const results = (await p.exec()) as (Record<string, unknown> | null)[];
  const counts = (offset: number) =>
    Object.fromEntries(
      dates.map((d, i) => [d, Object.fromEntries(Object.entries(results[offset + i] ?? {}).map(([k, v]) => [k, Number(v) || 0]))])
    );
  for (const line of formatPlacesReport(start, counts(0), counts(dates.length), dayKey())) console.log(line);
}

main().catch((err) => {
  console.error("places:report failed:", err instanceof Error ? err.name : "unknown");
  process.exit(1);
});
