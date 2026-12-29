import { readFileSync } from "node:fs";
import path from "node:path";
import { WITHHELD } from "../../lib/dig/withheld";

/** The words no list may hold: the public blocklist plus our withheld words (lib/dig/withheld.ts). A hand-picked
 * answer beats the first, never the second (finishCandidate in answers.ts). */
export function loadBlocklist(data: string): Set<string> {
  const lines = readFileSync(path.join(data, "ldnoobw", "en.txt"), "utf8").split(/\r?\n/);
  return new Set([...lines.map((l) => l.trim().toLowerCase()).filter(Boolean), ...WITHHELD]);
}
