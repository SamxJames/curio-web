import { NextRequest, NextResponse } from "next/server";
import { dayKey } from "@/lib/day";
import { parsePlacesEvent } from "@/lib/places/events";
import { isPlacesRateLimited, recordPlacesEvent } from "@/lib/places/server";
import { isLikelyBot } from "@/lib/traffic";

const MAX_BODY_BYTES = 1024;

/** The place-name test's one write endpoint, with /api/dig/event's safeguards: JSON only,
 * same-origin only, bots get a silent 204 before their body is read, a body cap, a
 * per-sender rate limit (keyed by a hash, never the address), nothing stored identifies
 * the sender, and a recording failure never surfaces to the page. */
export async function POST(req: NextRequest) {
  if (!req.headers.get("content-type")?.startsWith("application/json")) {
    return NextResponse.json({ error: "Unsupported content type." }, { status: 415 });
  }
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  if (isLikelyBot(req.headers.get("user-agent"))) return new NextResponse(null, { status: 204 });
  if (Number(req.headers.get("content-length")) > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Request body too large." }, { status: 413 });
  }
  const text = await req.text();
  if (text.length > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Request body too large." }, { status: 413 });
  }
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  const today = dayKey();
  const ev = parsePlacesEvent(body, today);
  if (!ev) return NextResponse.json({ error: "Unknown event." }, { status: 400 });
  // Vercel puts the caller's address first in x-forwarded-for.
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null;
  if (await isPlacesRateLimited(ip, ev, today)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429, headers: { "Cache-Control": "no-store" } });
  }
  try {
    await recordPlacesEvent(ev);
  } catch (err) {
    console.error("places: event failed", err instanceof Error ? err.name : "unknown");
  }
  return new NextResponse(null, { status: 204 });
}
