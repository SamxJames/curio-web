import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { Redis } from "@upstash/redis";
import { DAY_MS, dayKey, dayStart } from "../day";
import { cohortDay } from "./cohort";
import { digLaunchDate, isDateKey, isPastDay } from "./clock";
import { devDay } from "./devDay";
import { funnelFields, hasDailyLimit, overRateLimit, planFinish, type DigEvent } from "./events";
import { digKeys, type DigManifest } from "./keys";
import { encodeDay } from "./payload";
import type { DigDay } from "./types";
import { parseVerdictLog, type VerdictLog } from "./verdicts";
import { withholdDay } from "./withheld";

/** Server-only. Reads use Upstash in production and preview; writes only in production
 * (local dev can share production's Upstash, and must never read or write it). Locally,
 * days come from the pipeline's .dig-out/ files, else lib/dig/devDay.ts.
 *
 * Every function checks its gate before it touches a client, so a local run never builds
 * one that could reach production. */

export const readsRedis = () => process.env.VERCEL_ENV === "production" || process.env.VERCEL_ENV === "preview";
export const writesRedis = () => process.env.VERCEL_ENV === "production";

/** Built on first use, not at import. DIG_REDIS_REST_URL/TOKEN move the game onto its own
 * database later (architecture §12) without a code change; otherwise the site's shared
 * client, loaded lazily so importing this module never constructs lib/redis.ts's client. */
let client: Promise<Redis | null> | undefined;
function digRedis(): Promise<Redis | null> {
  client ??= (async () => {
    const url = process.env.DIG_REDIS_REST_URL, token = process.env.DIG_REDIS_REST_TOKEN;
    if (url && token) return new Redis({ url, token });
    return (await import("../redis")).redis;
  })();
  return client;
}

// Local and CI only (readsRedis() is false there). The ignore comment stops the bundler
// tracing the whole project into the server output because of this dynamic path.
const localDir = () => path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.DIG_LOCAL_DIR ?? ".dig-out");
const toCounts = (h: Record<string, unknown> | null | undefined) =>
  Object.fromEntries(Object.entries(h ?? {}).map(([k, v]) => [k, Number(v) || 0]));

export async function readDay(date: string): Promise<DigDay | null> {
  if (!isDateKey(date)) return null;
  if (readsRedis()) {
    const r = await digRedis();
    const day = (await r?.get<DigDay>(digKeys.day(date))) ?? null;
    return day && withholdDay(day);
  }
  const file = path.join(localDir(), "days", `${date}.json`);
  if (existsSync(file)) return JSON.parse(readFileSync(file, "utf8")) as DigDay;
  return encodeDay(devDay(date));
}

export async function readManifest(): Promise<DigManifest | null> {
  if (!readsRedis()) return null;
  const r = await digRedis();
  return (await r?.get<DigManifest>(digKeys.manifest)) ?? null;
}

async function builtDates(now: Date): Promise<string[]> {
  if (readsRedis()) return Object.keys((await readManifest())?.days ?? {});
  const days = path.join(localDir(), "days");
  if (existsSync(days)) return readdirSync(days).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, 10));
  const out: string[] = [];
  for (let t = dayStart(dayKey(now)).getTime() - DAY_MS, i = 0; i < 60; i++, t -= DAY_MS) out.push(dayKey(new Date(t)));
  return out;
}

/** Launched days before today, newest first. */
export async function pastDates(now: Date = new Date()): Promise<string[]> {
  const launch = digLaunchDate();
  return (await builtDates(now)).filter((d) => isPastDay(d, now, launch)).sort().reverse();
}

export async function recordFunnel(date: string, ev: DigEvent): Promise<void> {
  const fields = funnelFields(ev);
  if (!fields.length || !writesRedis()) return;
  const r = await digRedis();
  if (!r) return;
  const key = digKeys.funnel(date);
  const n = ev.kind === "start" && ev.first ? cohortDay(ev.first, date) : null;
  if (fields.length === 1 && n === null) {
    await r.hincrby(key, fields[0], 1);
    return;
  }
  const p = r.pipeline();
  for (const f of fields) p.hincrby(key, f, 1);
  if (ev.kind === "start" && ev.first && n !== null) p.hincrby(digKeys.cohort(ev.first), `d${n}`, 1);
  await p.exec();
}

/** One pipelined round trip: the score bucket, the funnel, rejected guesses, and the
 * day's spread read back for the end screen's percentile. */
export async function recordFinish(ev: Extract<DigEvent, { kind: "finish" }>): Promise<Record<string, number>> {
  if (!writesRedis()) return {};
  const r = await digRedis();
  if (!r) return {};
  const p = r.pipeline();
  for (const [key, field, by] of planFinish(ev)) p.hincrby(key, field, by);
  p.hgetall(digKeys.scores(ev.date));
  const results = await p.exec();
  return toCounts(results.at(-1) as Record<string, unknown> | null);
}

/** Counts this event against its sender and says whether it is over the limit (events.ts
 * RATE_LIMITS). The sender is a hash of the address and the day, never the address itself, and
 * the counters expire within two days. Production only; a Redis failure lets the event through. */
export async function isRateLimited(ip: string | null, ev: DigEvent, today: string, now: Date = new Date()): Promise<boolean> {
  if (!ip || !writesRedis()) return false;
  try {
    const r = await digRedis();
    if (!r) return false;
    const who = createHash("sha256").update(`${ip}|${today}`).digest("hex").slice(0, 16);
    const minuteKey = digKeys.rate(who, `m${Math.floor(now.getTime() / 60_000)}`);
    const daily = hasDailyLimit(ev.kind);
    const dayKey = digKeys.rate(who, `d${today}:${ev.kind}`);
    const p = r.pipeline();
    p.incr(minuteKey);
    p.expire(minuteKey, 120);
    if (daily) {
      p.incr(dayKey);
      p.expire(dayKey, 2 * 86_400);
    }
    const res = (await p.exec()) as unknown[];
    return overRateLimit(ev.kind, Number(res[0]) || 0, daily ? Number(res[2]) || 0 : null);
  } catch {
    return false;
  }
}

/** The guess is already a normalised key: parseDigEvent (events.ts cleanGuess) folds it
 * with normalizeKey, so "ice cream" and "icecream" count as one. It is stored as given. */
export async function recordClaim(ev: Extract<DigEvent, { kind: "claim" }>): Promise<void> {
  if (!writesRedis()) return;
  const r = await digRedis();
  if (r) await r.hincrby(digKeys.claims(ev.date, ev.prompt), ev.guess, 1);
}

/** One wrong guess, counted in the same hash a finish's rejected guesses go to. */
export async function recordMiss(ev: Extract<DigEvent, { kind: "miss" }>): Promise<void> {
  if (!writesRedis()) return;
  const r = await digRedis();
  if (r) await r.hincrby(digKeys.rejected(ev.date, ev.prompt), ev.guess, 1);
}

/** Everything the health cron reads, in one pipelined round trip. */
export async function healthReads(today: string, tomorrow: string, month: string) {
  if (!readsRedis()) return null;
  const r = await digRedis();
  if (!r) return null;
  const p = r.pipeline();
  p.get(digKeys.manifest);
  p.exists(digKeys.day(today));
  p.exists(digKeys.day(tomorrow));
  p.get(digKeys.usageAlert(month));
  const [manifest, todayExists, tomorrowExists, usageSent] = await p.exec();
  return {
    manifest: (manifest as DigManifest | null) ?? null,
    todayExists: Number(todayExists) === 1,
    tomorrowExists: Number(tomorrowExists) === 1,
    usageSent: Number(usageSent) || 0,
  };
}

const COUNTER_TTL = 35 * 24 * 60 * 60, FUNNEL_TTL = 90 * 24 * 60 * 60;

/** HINCRBY sets no expiry, and adding EXPIRE to every event would double the writes, so
 * the daily cron sets yesterday's (architecture §8): 16 commands a day. */
export async function housekeep(yesterday: string): Promise<void> {
  if (!writesRedis()) return;
  const r = await digRedis();
  if (!r) return;
  const p = r.pipeline();
  p.expire(digKeys.scores(yesterday), COUNTER_TTL);
  p.expire(digKeys.funnel(yesterday), FUNNEL_TTL);
  for (let i = 0; i < 7; i++) {
    p.expire(digKeys.rejected(yesterday, i), COUNTER_TTL);
    p.expire(digKeys.claims(yesterday, i), COUNTER_TTL);
  }
  await p.exec();
}

export async function writeHeartbeat(at: Date): Promise<void> {
  if (!writesRedis()) return;
  const r = await digRedis();
  if (r) await r.set(digKeys.heartbeat, at.toISOString());
}

export async function markUsageAlert(month: string, level: number): Promise<void> {
  if (!writesRedis()) return;
  const r = await digRedis();
  if (r) await r.set(digKeys.usageAlert(month), level, { ex: 40 * 24 * 60 * 60 });
}

export async function funnelDays(dates: string[]): Promise<Record<string, Record<string, number>>> {
  if (!readsRedis() || !dates.length) return {};
  const r = await digRedis();
  if (!r) return {};
  const p = r.pipeline();
  for (const d of dates) p.hgetall(digKeys.funnel(d));
  const results = await p.exec();
  const out: Record<string, Record<string, number>> = {};
  dates.forEach((d, i) => {
    const h = toCounts(results[i] as Record<string, unknown> | null);
    if (Object.keys(h).length) out[d] = h;
  });
  return out;
}

/** Returning-start counts per first-play date (field d<days>), {} when Redis is absent. */
/** The AI review's verdict log (scripts/dig/review.ts), for the admin page. Empty before the first review. */
export async function readVerdicts(): Promise<VerdictLog> {
  if (!readsRedis()) return {};
  const r = await digRedis();
  if (!r) return {};
  return parseVerdictLog(await r.get<unknown>(digKeys.verdicts));
}

export async function readCohorts(dates: string[]): Promise<Record<string, Record<string, number>>> {
  if (!readsRedis() || !dates.length) return {};
  const r = await digRedis();
  if (!r) return {};
  const p = r.pipeline();
  for (const d of dates) p.hgetall(digKeys.cohort(d));
  const results = await p.exec();
  const out: Record<string, Record<string, number>> = {};
  dates.forEach((d, i) => {
    const h = toCounts(results[i] as Record<string, unknown> | null);
    if (Object.keys(h).length) out[d] = h;
  });
  return out;
}
