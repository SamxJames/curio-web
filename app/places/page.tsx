import type { Metadata } from "next";
import PlaceGame from "@/components/places/PlaceGame";
import { dayKey } from "@/lib/day";
import { PLACES } from "@/lib/places/places";
import { placeForDate } from "@/lib/places/schedule";

export const metadata: Metadata = {
  title: "Which place is this? | Curio",
  description: "Guess the place from what its name means. A new one every day, the same for everyone.",
  alternates: { canonical: "/places" },
  robots: { index: false, follow: true },
};

// The place changes with the UTC date, so this must not be prerendered at build time.
export const dynamic = "force-dynamic";

export default function PlacesPage() {
  const date = dayKey();
  // Only today's place is passed to the client: the rest of the list stays on the server.
  const { place, number } = placeForDate(PLACES, date);
  return <PlaceGame place={place} number={number} date={date} />;
}
