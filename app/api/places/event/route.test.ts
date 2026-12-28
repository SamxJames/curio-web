import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/places/server", () => ({
  recordPlacesEvent: vi.fn(async () => {}),
  isPlacesRateLimited: vi.fn(async () => false),
}));
import * as server from "@/lib/places/server";
import { POST } from "./route";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2027-01-10T23:00:00Z"));
});
afterEach(() => { vi.useRealTimers(); vi.clearAllMocks(); });

const play = { kind: "play", date: "2027-01-10" };
const post = (body: unknown, headers: Record<string, string> = {}) =>
  POST(new NextRequest("http://localhost/api/places/event", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
    headers: { "content-type": "application/json", "user-agent": "Mozilla/5.0", ...headers },
  }));

describe("/api/places/event", () => {
  it("records a good event, rate-limited on the first forwarded address", async () => {
    const res = await post(play, { "x-forwarded-for": "1.2.3.4, 5.6.7.8", "sec-fetch-site": "same-origin" });
    expect(res.status).toBe(204);
    expect(server.isPlacesRateLimited).toHaveBeenCalledWith("1.2.3.4", play, "2027-01-10");
    expect(server.recordPlacesEvent).toHaveBeenCalledWith(play);
  });
  it("refuses other content types and other sites", async () => {
    expect((await post(play, { "content-type": "text/plain" })).status).toBe(415);
    expect((await post(play, { "sec-fetch-site": "cross-site" })).status).toBe(403);
    expect(server.recordPlacesEvent).not.toHaveBeenCalled();
  });
  it("drops bots silently", async () => {
    expect((await post("junk", { "user-agent": "Googlebot" })).status).toBe(204);
    expect(server.recordPlacesEvent).not.toHaveBeenCalled();
  });
  it("caps the body at 1 KB", async () => {
    expect((await post({ ...play, pad: "x".repeat(1100) })).status).toBe(413);
    expect((await post(play, { "content-length": "5000" })).status).toBe(413);
  });
  it("answers 400 to junk", async () => {
    expect((await post("{")).status).toBe(400);
    expect((await post({ kind: "play", date: "2027-01-01" })).status).toBe(400);
    expect(server.recordPlacesEvent).not.toHaveBeenCalled();
  });
  it("answers 429 when limited", async () => {
    vi.mocked(server.isPlacesRateLimited).mockResolvedValueOnce(true);
    expect((await post(play)).status).toBe(429);
    expect(server.recordPlacesEvent).not.toHaveBeenCalled();
  });
  it("never surfaces a recording error", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(server.recordPlacesEvent).mockRejectedValueOnce(new Error("down"));
    expect((await post(play)).status).toBe(204);
    log.mockRestore();
  });
});
