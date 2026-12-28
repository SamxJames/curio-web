import { DAY_MS, dayKey, dayStart } from "../day";
import { TRAFFIC_SOURCES } from "../traffic";

/** The test's gate (issue #33) and the text of the report. Pure. */

export const GATE_DAYS = 14;
export const GATE_FINISHERS = 200;
export const GATE_RETURN_RATE = 0.15;

type Hashes = Record<string, Record<string, number>>;

export const gateDates = (start: string): string[] =>
  Array.from({ length: GATE_DAYS }, (_, i) => dayKey(new Date(dayStart(start).getTime() + i * DAY_MS)));

export function summarizePlacesGate(days: Hashes, cohorts: Hashes, start: string, today: string) {
  const dates = gateDates(start);
  const sum = (hashes: Hashes, field: string) => dates.reduce((t, d) => t + (Number(hashes[d]?.[field]) || 0), 0);
  const finishers = sum(days, "finish:new");
  const returned = sum(cohorts, "returned");
  const rate = finishers ? returned / finishers : null;
  const windowComplete = today > dates[GATE_DAYS - 1];
  const passed = finishers >= GATE_FINISHERS && (rate ?? 0) >= GATE_RETURN_RATE;
  const verdict: "pass" | "fail" | "running" = !windowComplete ? "running" : passed ? "pass" : "fail";
  return { finishers, returned, rate, windowComplete, verdict };
}

const COLUMNS = ["views*", "plays", "finishes", "new", "returns", "shares"];
const row = (label: string, cells: (string | number)[]) =>
  label.padEnd(10) + cells.map((c) => String(c).padStart(10)).join("");

export function formatPlacesReport(start: string, days: Hashes, cohorts: Hashes, today: string): string[] {
  const dates = gateDates(start);
  const s = summarizePlacesGate(days, cohorts, start, today);
  const rate = s.rate === null ? "no rate yet" : `${(s.rate * 100).toFixed(1)}%`;
  const out = [
    `${s.verdict.toUpperCase()}: ${s.finishers} of ${GATE_FINISHERS} first-time finishers, ${s.returned} back on a later day (${rate}, needs ${GATE_RETURN_RATE * 100}%). Window ${dates[0]} to ${dates[GATE_DAYS - 1]}.`,
    "",
    row("date", COLUMNS),
  ];
  for (const d of dates.filter((d) => d <= today)) {
    const h = days[d] ?? {};
    const views = Object.entries(h).reduce((t, [f, n]) => (f.startsWith("view:") ? t + n : t), 0);
    out.push(row(d, [views, ...["play", "finish", "finish:new", "return", "share"].map((f) => h[f] ?? 0)]));
  }
  out.push("* views includes bots", "", "new finishers by source");
  const bySource = TRAFFIC_SOURCES.map((source) => ({
    source,
    n: dates.reduce((t, d) => t + (days[d]?.[`finish:new:${source}`] ?? 0), 0),
  }))
    .filter((r) => r.n > 0)
    .sort((a, b) => b.n - a.n);
  for (const r of bySource) out.push(`  ${r.source.padEnd(12)}${String(r.n).padStart(6)}`);
  if (!bySource.length) out.push("  none yet");
  return out;
}
