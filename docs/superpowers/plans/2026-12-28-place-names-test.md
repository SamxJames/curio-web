# Place-names test page: implementation plan

> **For agentic workers:** built with superpowers:subagent-driven-development. Tasks 1 and 3 can run in parallel; both code against the types below.

**Goal:** one public, unlinked page at `/places` where anyone can guess a famous place from what its name means, with trustworthy counts of first finishes and later-day returns.

**Architecture:** a server component picks today's place from a 30-item bank and passes only that place to a client game. Game state lives in localStorage. A small same-origin endpoint counts events in Upstash, in production only. A read-only script prints the two gate numbers.

**Tech stack:** Next 16.3 (read `node_modules/next/dist/docs/` first), React 19, TypeScript, Tailwind tokens, Vitest, Upstash.

**Spec:** issue #33 and `docs/siblings/place-names-spike.md` (Recommendation, section 5).

## Global constraints
- Gate: at least 200 first-time finishers within 14 days of posting, and at least 15% of them back on a later day.
- Archive, never backlog: no streaks, "you missed", unseen counts, "N of 30" or completion percentages. Never offer earlier places as something to catch up on.
- UI uses `components/ui/*` and the tokens in `app/globals.css`; no arbitrary Tailwind values, no raw `<button>` or `<input>`. `npm run guard` must pass.
- Redis writes only when `VERCEL_ENV === "production"`. Keys start `curio:places:`. Nothing stored identifies a person.
- Days are UTC, through `lib/day.ts`.
- No links to `/places` from the rest of Curio; page is `noindex`.
- The other 29 places never reach the browser.

## Shared types (already written: `lib/places/types.ts`)
See that file. `PlaceStore`, `PlaceGame`, `Place` and `PlacesEvent` are the contract.

---

### Task 1: Logic, counting and report
**Files (create):** `lib/places/schedule.ts`, `lib/places/guess.ts`, `lib/places/game.ts`, `lib/places/events.ts`, `lib/places/server.ts`, `lib/places/gate.ts`, a `*.test.ts` beside each, `app/api/places/event/route.ts` plus `route.test.ts`, `scripts/placesReport.ts`. **Modify:** `package.json` (`"places:report": "tsx --env-file=.env.local scripts/placesReport.ts"`).

**Produces:**
- `placeForDate(places: Place[], date: string): { place: Place; number: number }`: index is days since `PLACES_START = "2027-01-04"`, wrapped with a true modulo so earlier dates work. `number` is that day count plus 1, never below 1.
- `isCorrectPlace(guess: string, place: Place): boolean` and `isClosePlace(guess, place): boolean`: compare against `name` and every `accept`. Fold case, accents (NFD, strip marks), punctuation, repeated spaces and a leading "the ". Do **not** use puzzleGuess's plural or UK/US folding. Close means edit distance 1, or 2 for answers of 8+ letters, and not correct. Export `normalizePlace(s)`.
- `applyGuess(game: PlaceGame, guess: string, place: Place): { game: PlaceGame; feedback: "wrong" | "close" | "repeat" | null }` and `revealClue(game): PlaceGame`. Same rules as `components/PuzzleGame.tsx`: a wrong guess reveals the next clue, a wrong guess on clue 3 fails, 2 close guesses are free, repeats are free, blank guesses do nothing. Saved guesses are cut to 40 characters.
- `newGame(): PlaceGame`; `firstFinishDate(store: PlaceStore): string | null` (earliest date key with a finished game).
- `parsePlacesEvent(body: unknown, today: string): PlacesEvent | null`: `date` must be today or yesterday (a game can cross midnight). `source` must pass `isTrafficSource`. On `return`, `first` must be a real date, before `date`, and at most 60 days back.
- `placesIncrs(ev): [key: string, field: string][]`. Day hash `curio:places:day:<date>`: view → `view:<source>`; play → `play`; finish → `finish`, `solved:<clues>` (`solved:0` for a fail), and when new `finish:new` and `finish:new:<source>`; share → `share`. Return → `return` on the day hash and `returned` on `curio:places:cohort:<first>`.
- `recordPlacesEvent(ev)`, `isPlacesRateLimited(ip, ev, today)`: hashed sender as in `lib/dig/server.ts`; 30 events a minute, 10 finishes a day; counters expire. Give the data keys a 180-day expiry. Check the production gate before touching any client. A Redis failure lets the event through.
- Route: copy the safeguards of `app/api/dig/event/route.ts` in the same order (JSON only, same-origin, bots get a silent 204, 1 KB body cap, 400 on junk, 429 when limited, 204 otherwise, recording errors never surface).
- `summarizePlacesGate(days, cohorts, start, today)`: over `start` to `start + 13`, returns `{ finishers, returned, rate: number | null, windowComplete: boolean, verdict: "pass" | "fail" | "running" }`. `running` until today is after the window. `pass` needs finishers >= 200 and rate >= 0.15.
- Report: `npm run places:report -- <posted date>`. Read-only (HGETALL). Prints the verdict line, then per day: views (labelled "includes bots"), plays, finishes, new finishers, returns, shares; then new finishers by source.

### Task 2: The 30 places
**Files (create):** `lib/places/places.ts` (exports `PLACES: Place[]`), `lib/places/places.test.ts`.
The meaning of each name must be supported by both the Wikipedia article and the Wiktionary entry, or be hedged. Supporting detail must be in the Wikipedia article. Tests: 30 entries, unique slugs, 3 clues, no clue contains any accepted answer, 2+ https sources, story of 40 to 120 words, no em dashes.

### Task 3: The page
**Files (create):** `app/places/page.tsx`, `app/places/opengraph-image.tsx`, `components/places/PlaceGame.tsx`, `components/places/PlaceGame.test.tsx`, `lib/places/storage.ts` plus test, `lib/places/client.ts` plus test.
- Page: `force-dynamic`, noindex, canonical `/places`, own title and description, passes `{ place, number, date }`.
- Storage: `curio:places` in localStorage through `useSyncExternalStore`, versioned, safe on corrupt data, and playable in memory when storage is blocked.
- Client events: `view` once per tab session; `play` on the first guess or clue request of a day; `return` once ever per browser, on the first guess or clue request on a day after its first finish; `finish` once per day; `share` after a real share or copy.
- Opening the page alone must send nothing but `view`. This is what keeps link checkers out of the gate numbers.
- A tab left open overnight reloads when it becomes visible on a new UTC day, unless a game is part-played.

### Task 4: Verify
Independent fact check of all 30 places; code review; `npm run check`; `npm run build`; play it in a real browser at phone size (solve, fail, reload, next-day return).

### Task 5: Hand-off
Post drafts in `docs/launch/2027-01-places-test.md`; PR with `Closes #33`; label `needs:sam` and stop.
