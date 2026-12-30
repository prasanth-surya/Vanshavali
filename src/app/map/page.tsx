import { MapPin, Swords } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Navbar } from "@/components/navbar";
import type { Pin } from "@/components/mini-map";
import { ZoomMap } from "@/components/zoom-map";
import { getGraph } from "@/lib/graph";
import { parseHDate } from "@/lib/graph/dates";
import { allOf, idToSlug } from "@/lib/graph/queries";
import type { Event, Place } from "@/lib/graph/types";

export const metadata: Metadata = {
  title: "Map",
  description: "Where it happened: every war, treaty and building on one map of the subcontinent, with the places that saw the most.",
};

// The map: every dated event that has a place, as a pin. Wars are red,
// the rest the accent colour; the ones every school book has are bigger.
// Under it, the places that saw the most, so Panipat and Delhi stand out.
const yearOf = (d: Event["date"]) => parseHDate(d)?.year;
const kinds: Record<Event["kind"], string> = { battle: "Battle", siege: "Siege", treaty: "Treaty", founding: "New city", death: "Death", building: "Built", phase: "Period", find: "Found", artefact: "Object", other: "Event" };

export default function MapPage() {
  const g = getGraph();
  const events = allOf<Event>(g, "event").filter((e) => e.place && g.nodes.get(e.place)?.type === "place");
  const placeOf = (e: Event) => g.nodes.get(e.place!) as Place;
  // Places by how much happened there.
  const byPlace = new Map<string, { place: Place; events: Event[] }>();
  for (const e of events) {
    const p = placeOf(e);
    byPlace.set(p.id, { place: p, events: [...(byPlace.get(p.id)?.events ?? []), e] });
  }
  const yearText = (e: Event) => {
    const y = yearOf(e.date);
    return y === undefined ? "" : y < 0 ? `${-y} BCE` : `${y}`;
  };
  const isWar = (e: Event) => e.kind === "battle" || e.kind === "siege";
  // One pin per place (three battles of Panipat share one spot), the card
  // listing what happened there; the pin opens the biggest of them.
  const pins: Pin[] = [...byPlace.values()]
    .sort((a, b) => Math.min(...a.events.map((e) => e.significance)) - Math.min(...b.events.map((e) => e.significance)))
    .map(({ place, events: evs }) => {
      const sorted = evs.slice().sort((a, b) => (yearOf(a.date) ?? 0) - (yearOf(b.date) ?? 0));
      const top = evs.slice().sort((a, b) => b.significance - a.significance || (yearOf(a.date) ?? 0) - (yearOf(b.date) ?? 0))[0];
      const one = evs.length === 1;
      return {
        lat: place.lat,
        lon: place.lon,
        label: one ? top.name : place.name,
        kind: one ? kinds[top.kind] : `${evs.length} events`,
        when: one ? yearText(top) : undefined,
        place: one ? place.name : place.modernName ? `now ${place.modernName}` : undefined,
        detail: one ? (top.outcome ?? (top.summary.length > 140 ? `${top.summary.slice(0, 137).trimEnd()}…` : top.summary)) : undefined,
        lines: one ? undefined : [...sorted.slice(0, 7).map((e) => `${yearText(e)} · ${e.name}`), ...(sorted.length > 7 ? [`and ${sorted.length - 7} more`] : [])],
        href: `/e/${idToSlug(top.id)}`,
        big: evs.some((e) => e.significance === 3),
        war: evs.some(isWar),
      };
    });
  const busiest = [...byPlace.values()].sort((a, b) => b.events.length - a.events.length || a.place.name.localeCompare(b.place.name));

  return (
    <>
    <Navbar current="map" />
    <main className="mx-auto w-full max-w-5xl px-4 py-4 md:px-6 md:py-6">
      <header className="rounded-2xl border border-border bg-card p-4 shadow-[0_8px_24px_-12px_rgb(0_0_0/0.4)] sm:p-5">
        <p className="text-xs text-muted">Vanshavali · the history of India</p>
        <h1 className="mt-0.5 flex items-center gap-2 text-lg font-semibold tracking-tight">
          <MapPin className="size-5 text-accent" aria-hidden="true" />
          Where it happened
        </h1>
        <p className="mt-3 text-[13px] text-muted">
          {events.length} events on {byPlace.size} places. Red is a war, the rest are treaties, buildings and finds; the big dots are the ones every school book has. Rest on a dot to see what happened there, tap it to read. Scroll or pinch to zoom in, drag to move about.
        </p>
      </header>

      <section className="mt-3 overflow-hidden rounded-2xl border border-border bg-card shadow-[0_8px_24px_-12px_rgb(0_0_0/0.4)]">
        <ZoomMap pins={pins} />
      </section>

      <section className="mt-3 rounded-2xl border border-border bg-card p-4 shadow-[0_8px_24px_-12px_rgb(0_0_0/0.4)] sm:p-5">
        <h2 className="text-[11px] font-bold tracking-wider text-muted uppercase">The places that saw the most</h2>
        <ol className="mt-2 grid grid-cols-[minmax(0,1fr)] gap-x-6 gap-y-1 sm:grid-cols-[repeat(2,minmax(0,1fr))]">
          {busiest.slice(0, 30).map(({ place, events: evs }) => (
            <li key={place.id} className="flex min-w-0 items-baseline justify-between gap-3 border-b border-border/60 py-1.5 text-[14px] last:border-0">
              <span className="min-w-0">
                <span className="font-semibold">{place.name}</span>
                {place.modernName && <span className="text-muted"> (now {place.modernName})</span>}
                <span className="block truncate text-[12px] text-muted">
                  {evs
                    .slice()
                    .sort((a, b) => (yearOf(a.date) ?? 0) - (yearOf(b.date) ?? 0))
                    .map((e) => (
                      <Link key={e.id} href={`/e/${idToSlug(e.id)}`} className="mr-2 underline-offset-4 hover:underline">
                        {yearText(e)}
                      </Link>
                    ))}
                </span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 text-[12px] font-semibold tabular-nums text-muted">
                {evs.some((e) => e.kind === "battle" || e.kind === "siege") && <Swords className="size-3.5 text-bad" aria-hidden="true" />}
                {evs.length}
              </span>
            </li>
          ))}
        </ol>
      </section>
    </main>
    </>
  );
}
