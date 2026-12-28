import { describe, expect, it } from "vitest";
import { formatPlacesReport, gateDates, summarizePlacesGate } from "./gate";

const start = "2027-01-04";
const after = "2027-01-18";
const gate = (finishers: number, returned: number, today = after) =>
  summarizePlacesGate({ [start]: { "finish:new": finishers } }, { [start]: { returned } }, start, today);

describe("summarizePlacesGate", () => {
  it("covers 14 days from the start", () => {
    const dates = gateDates(start);
    expect(dates).toHaveLength(14);
    expect([dates[0], dates[13]]).toEqual(["2027-01-04", "2027-01-17"]);
  });
  it("sums only the window", () => {
    const days = { "2027-01-03": { "finish:new": 50 }, "2027-01-04": { "finish:new": 3 }, "2027-01-17": { "finish:new": 1 }, "2027-01-18": { "finish:new": 9 } };
    const cohorts = { "2027-01-03": { returned: 5 }, "2027-01-04": { returned: 1 }, "2027-01-18": { returned: 4 } };
    expect(summarizePlacesGate(days, cohorts, start, after)).toMatchObject({ finishers: 4, returned: 1, rate: 0.25 });
  });
  it("is running until today is past the window", () => {
    expect(gate(500, 500, "2027-01-17")).toMatchObject({ windowComplete: false, verdict: "running" });
    expect(gate(500, 500, after)).toMatchObject({ windowComplete: true, verdict: "pass" });
  });
  it("needs 200 finishers and a 15% rate", () => {
    expect(gate(200, 30).verdict).toBe("pass");
    expect(gate(199, 100).verdict).toBe("fail");
    expect(gate(200, 29).verdict).toBe("fail");
  });
  it("has no rate without finishers", () => {
    expect(summarizePlacesGate({}, {}, start, after)).toMatchObject({ finishers: 0, rate: null, verdict: "fail" });
  });
});

describe("formatPlacesReport", () => {
  const days = {
    "2027-01-04": { "view:hn": 7, "view:direct": 2, play: 5, finish: 4, "finish:new": 4, "finish:new:hn": 3, "finish:new:direct": 1, share: 1 },
    "2027-01-05": { return: 2, "finish:new:hn": 2 },
  };
  const out = formatPlacesReport(start, days, { "2027-01-04": { returned: 2 } }, "2027-01-05").join("\n");

  it("leads with the verdict", () => {
    expect(out.split("\n")[0]).toBe("RUNNING: 4 of 200 first-time finishers, 2 back on a later day (50.0%, needs 15%). Window 2027-01-04 to 2027-01-17.");
  });
  it("lists days up to today, marking that views include bots", () => {
    expect(out).toContain("includes bots");
    expect(out).toMatch(/2027-01-04\s+9\s+5\s+4\s+4\s+0\s+1/);
    expect(out).toMatch(/2027-01-05\s+0\s+0\s+0\s+0\s+2\s+0/);
    expect(out).not.toContain("2027-01-06");
  });
  it("totals new finishers by source", () => {
    expect(out).toMatch(/hn\s+5\n\s*direct\s+1/);
  });
});
