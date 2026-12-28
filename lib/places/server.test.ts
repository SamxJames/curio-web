import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isPlacesRateLimited, recordPlacesEvent } from "./server";

/** Nothing here connects to Redis: the shared client is a fake. `loaded` counts imports. */
const h = vi.hoisted(() => {
  const pipe = {
    hincrby: vi.fn(),
    incr: vi.fn(),
    expire: vi.fn(),
    exec: vi.fn(async (): Promise<unknown[]> => []),
  };
  return { pipe, pipeline: vi.fn(() => pipe), loaded: vi.fn() };
});
vi.mock("../redis", () => {
  h.loaded();
  return { redis: { pipeline: h.pipeline } };
});

const today = "2027-01-10";
beforeEach(() => vi.stubEnv("VERCEL_ENV", "production"));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("outside production", () => {
  // First in the file, so the client module has not been imported yet.
  it("never loads a client", async () => {
    for (const env of ["", "preview", "development"]) {
      vi.stubEnv("VERCEL_ENV", env);
      await recordPlacesEvent({ kind: "play", date: today });
      expect(await isPlacesRateLimited("1.2.3.4", { kind: "play", date: today }, today)).toBe(false);
    }
    expect(h.loaded).not.toHaveBeenCalled();
    expect(h.pipeline).not.toHaveBeenCalled();
  });
});

describe("recordPlacesEvent", () => {
  it("increments each field and keeps data keys for 180 days", async () => {
    await recordPlacesEvent({ kind: "return", date: today, first: "2027-01-05" });
    expect(h.pipe.hincrby.mock.calls).toEqual([
      ["curio:places:day:2027-01-10", "return", 1],
      ["curio:places:cohort:2027-01-05", "returned", 1],
    ]);
    expect(h.pipe.expire.mock.calls).toEqual([
      ["curio:places:day:2027-01-10", 180 * 86_400],
      ["curio:places:cohort:2027-01-05", 180 * 86_400],
    ]);
    expect(h.pipe.exec).toHaveBeenCalledTimes(1);
  });
});

describe("isPlacesRateLimited", () => {
  const finish = { kind: "finish", date: today, clues: 1, source: "direct" } as const;
  const now = new Date("2027-01-10T12:00:00Z");

  it("counts a hashed sender in counters that expire", async () => {
    h.pipe.exec.mockResolvedValueOnce([1, 1, 1, 1]);
    expect(await isPlacesRateLimited("1.2.3.4", finish, today, now)).toBe(false);
    const keys = h.pipe.incr.mock.calls.map((c) => String(c[0]));
    expect(keys).toHaveLength(2);
    for (const k of keys) {
      expect(k).toMatch(/^curio:places:rate:[0-9a-f]{16}:/);
      expect(k).not.toContain("1.2.3.4");
    }
    expect(h.pipe.expire.mock.calls.map((c) => c[1])).toEqual([120, 2 * 86_400]);
  });
  it("limits by the minute and by finishes a day", async () => {
    h.pipe.exec.mockResolvedValueOnce([31, 1]);
    expect(await isPlacesRateLimited("1.2.3.4", { kind: "play", date: today }, today, now)).toBe(true);
    h.pipe.exec.mockResolvedValueOnce([1, 1, 11, 1]);
    expect(await isPlacesRateLimited("1.2.3.4", finish, today, now)).toBe(true);
  });
  it("lets the event through without an address or when Redis fails", async () => {
    expect(await isPlacesRateLimited(null, finish, today, now)).toBe(false);
    h.pipe.exec.mockRejectedValueOnce(new Error("down"));
    expect(await isPlacesRateLimited("1.2.3.4", finish, today, now)).toBe(false);
  });
});
