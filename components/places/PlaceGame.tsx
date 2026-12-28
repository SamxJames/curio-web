"use client";

import { useEffect, useState } from "react";
import { Share } from "lucide-react";
import LetterTiles from "@/components/LetterTiles";
import Button from "@/components/ui/Button";
import TextField from "@/components/ui/TextField";
import { dayKey } from "@/lib/day";
import { actionEvents, buildPlaceShareText, sendPlacesEvent, sendViewOnce, shouldReload } from "@/lib/places/client";
import { applyGuess, newGame, revealClue } from "@/lib/places/game";
import { markReturned, readPlaceStore, savePlaceGame, usePlaceStore } from "@/lib/places/storage";
import type { Place, PlaceGame as Game } from "@/lib/places/types";
import { MAX_FREE_CLOSE_GUESSES, revealedLetterPositions } from "@/lib/puzzleGuess";
import { shareOrCopy } from "@/lib/shareOrCopy";
import { getArrivalSource } from "@/lib/trafficClient";

const CLUE_LABELS = ["What the name means", "The story behind it", "Where it is"] as const;

type Feedback = "wrong" | "close" | "lastClose" | "repeat" | null;

const FEEDBACK_TEXT: Record<Exclude<Feedback, null>, string> = {
  wrong: "Not quite. Here's another clue.",
  close: "So close! Check your spelling. That one didn't cost a guess.",
  lastClose: "So close! Check your spelling. That one was free, but the next near miss will count.",
  repeat: "You've already tried that one.",
};

const LABEL_CLASS = "font-sans text-xs tracking-wide text-ink-faint";

/** The answer as one row of letter tiles per word, wrapping between words. Screen readers get one
 * label for the whole answer. While playing, a hyphen also splits words so it never shows as a
 * blank tile; when the game is over the name is shown as written. */
export function NameTiles({ name, game }: { name: string; game: Game }) {
  const done = game.status !== "playing";
  const words = name.split(done ? /\s+/ : /[\s-]+/).filter(Boolean);
  const rows = words.map((word) => ({
    word,
    letters: Array.from(word),
    revealed: done ? [] : revealedLetterPositions(word, game.cluesRevealed),
  }));
  const label = done
    ? name
    : `${rows.length} ${rows.length === 1 ? "word" : "words"}. ` +
      rows
        .map(({ letters, revealed }, i) => {
          const shown = revealed.length
            ? `: ${letters.map((l, j) => (revealed.includes(j) ? l.toUpperCase() : "blank")).join(", ")}`
            : "";
          return `Word ${i + 1}, ${letters.length} letters${shown}.`;
        })
        .join(" ");

  return (
    <div role="img" aria-label={label} className="flex flex-wrap gap-x-5 gap-y-2">
      {rows.map(({ word, letters, revealed }, i) => (
        // The width is the row at full tile size (2.5rem tiles, 0.375rem gaps). Without it the
        // empty tiles would collapse inside a wrapping row; a long word shrinks to the screen.
        <div
          key={i}
          aria-hidden="true"
          className="min-w-0 max-w-full"
          style={{ width: `${letters.length * 2.875 - 0.375}rem` }}
        >
          <LetterTiles word={word} revealed={revealed} outcome={game.status} />
        </div>
      ))}
    </div>
  );
}

export function EndScreen({
  place,
  game,
  copied,
  onShare,
}: {
  place: Place;
  game: Game;
  copied: boolean;
  onShare: () => void;
}) {
  return (
    <div role="status" className="mt-8">
      <p className="font-sans text-sm text-ink-soft">
        {game.status === "solved" ? "Solved it." : "This one got away."}
      </p>
      <h2 className="mt-3">
        <NameTiles name={place.name} game={game} />
      </h2>
      <p className="mt-4 max-w-[46ch] font-serif text-lg leading-relaxed text-ink">It means: {place.meaning}</p>
      {place.story.map((paragraph, i) => (
        <p key={i} className="mt-4 max-w-[46ch] font-serif text-lg leading-relaxed text-ink">
          {paragraph}
        </p>
      ))}

      <Button className="mt-6 inline-flex items-center gap-2 border border-transparent" onClick={onShare}>
        <Share size={15} strokeWidth={1.75} />
        {copied ? "Copied" : "Share your result"}
      </Button>
      <p className="mt-6 font-sans text-sm text-ink-soft">Tomorrow: another place.</p>

      <div className="mt-10 border-t border-line pt-6 font-sans text-xs text-ink-faint">
        <p>Sources</p>
        <ul className="mt-2 space-y-1">
          {place.sources.map((source) => (
            <li key={source.url}>
              <a href={source.url} className="break-words underline underline-offset-2 hover:text-ink">
                {source.title}
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-3">
          <a
            href="https://creativecommons.org/licenses/by-sa/4.0/"
            className="underline underline-offset-2 hover:text-ink"
          >
            Adapted from Wikipedia and Wiktionary, CC BY-SA 4.0
          </a>
        </p>
      </div>
    </div>
  );
}

export default function PlaceGame({ place, number, date }: { place: Place; number: number; date: string }) {
  const stored = usePlaceStore().games[date];
  const game = stored ?? newGame();
  const [guess, setGuess] = useState("");
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [shareCopied, setShareCopied] = useState(false);

  useEffect(() => sendViewOnce(date), [date]);

  useEffect(() => {
    function onVisible() {
      if (document.visibilityState !== "visible") return;
      if (shouldReload(date, dayKey(), readPlaceStore().games[date])) window.location.reload();
    }
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [date]);

  /** Saves a guess or clue request and counts it. */
  function commit(after: Game) {
    const { events, returned } = actionEvents(readPlaceStore(), date, after, getArrivalSource());
    savePlaceGame(date, after);
    if (returned) markReturned();
    events.forEach(sendPlacesEvent);
  }

  function handleGuess(e: React.FormEvent) {
    e.preventDefault();
    if (game.status !== "playing" || !guess.trim()) return;
    const result = applyGuess(game, guess, place);
    const freeUsed = result.game.guesses.filter((g) => g.free).length;
    setFeedback(result.feedback === "close" && freeUsed >= MAX_FREE_CLOSE_GUESSES ? "lastClose" : result.feedback);
    if (result.feedback !== "repeat") commit(result.game);
    setGuess("");
  }

  function handleNeedAnotherClue() {
    if (game.status !== "playing" || game.cluesRevealed >= 3) return;
    setFeedback(null);
    commit(revealClue(game));
  }

  async function handleShare() {
    const cluesUsed = game.status === "solved" ? game.cluesRevealed : null;
    const how = await shareOrCopy(buildPlaceShareText(number, cluesUsed, window.location.host));
    if (how === "shared" || how === "copied") sendPlacesEvent({ kind: "share", date });
    if (how === "copied") {
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2000);
    }
  }

  return (
    <div className="mx-auto max-w-page px-6 py-16">
      <p className={LABEL_CLASS}>Place #{number}</p>
      <h1 className="mt-3 font-serif text-3xl">Which place is this?</h1>
      <p className="mt-2 font-sans text-base text-ink-soft">
        Guess the place from what its name means. A new one every day, the same for everyone.
      </p>

      {game.status === "playing" ? (
        <div className="mt-8 space-y-4">
          <p className="font-sans text-base text-ink">The answer is {place.kind}.</p>
          {place.clues.slice(0, game.cluesRevealed).map((clue, i) => (
            <div key={i}>
              <p className={LABEL_CLASS}>{CLUE_LABELS[i]}</p>
              <p className="mt-1 font-serif text-lg leading-relaxed text-ink">{clue}</p>
            </div>
          ))}

          <div className="pt-4">
            <NameTiles name={place.name} game={game} />
          </div>

          <div className="mt-6">
            <p aria-live="polite" className="font-sans text-sm text-ink-soft">
              Guess {game.cluesRevealed} of 3
            </p>
            <form onSubmit={handleGuess} className="mt-2 flex gap-2">
              <div className="min-w-0 flex-1">
                <TextField
                  type="text"
                  value={guess}
                  onChange={(e) => setGuess(e.target.value)}
                  placeholder="Type your guess…"
                  aria-label="Your guess"
                  autoComplete="off"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint="go"
                />
              </div>
              <Button type="submit">Guess</Button>
            </form>
          </div>
          <p
            role="status"
            className={
              feedback === "wrong" || feedback === "repeat"
                ? "font-sans text-sm text-danger"
                : "font-sans text-sm text-accent-deep"
            }
          >
            {feedback ? FEEDBACK_TEXT[feedback] : ""}
          </p>
          {game.guesses.length > 0 && (
            <div>
              <p className={LABEL_CLASS}>Tried</p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {game.guesses.map((g, i) => (
                  <li
                    key={i}
                    className={
                      g.free
                        ? "rounded-full border border-dashed border-accent px-3 py-1 font-sans text-sm text-ink-soft"
                        : "rounded-full border border-line px-3 py-1 font-sans text-sm text-ink-faint line-through"
                    }
                  >
                    {g.text}
                    {g.free && <span className="text-accent-deep"> · close</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {game.cluesRevealed < 3 && (
            <Button variant="link" className="text-xs" onClick={handleNeedAnotherClue}>
              I need another clue
            </Button>
          )}
        </div>
      ) : (
        <EndScreen place={place} game={game} copied={shareCopied} onShare={handleShare} />
      )}
    </div>
  );
}
