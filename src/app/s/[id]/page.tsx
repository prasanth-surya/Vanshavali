import { Crown, Landmark, MapPin, Swords } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Navbar } from "@/components/navbar";
import { Portrait } from "@/components/portrait";
import { RegionMap } from "@/components/region-map";
import { getGraph } from "@/lib/graph";
import { formatHDate, parseHDate } from "@/lib/graph/dates";
import { allOf, idToSlug } from "@/lib/graph/queries";
import type { Chapter, Event, Place } from "@/lib/graph/types";
import { chaptersInRegion, fullName, nowIn, regionById, regionOfPlace, regions } from "@/lib/regions";
import { chapterTone } from "@/lib/tree/tones";
import { worldOf } from "@/lib/tree/world";

export function generateStaticParams() {
  return regions.map((r) => ({ id: r.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const r = regionById.get(id);
  if (!r) return {};
  return { title: `History of ${fullName(r)}`, description: `Who ruled in ${nowIn(r)}, the wars fought there, and the places that saw them.` };
}

const yearOf = (d: Event["date"]) => parseHDate(d)?.year;
const yearText = (y?: number) => (y === undefined ? "" : y < 0 ? `${-y} BCE` : `${y}`);

// One state's page: the houses that ruled here as a timeline, the wars
// fought here, the places, and the famous rulers of those houses.
export default async function StatePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = regionById.get(id);
  if (!r) notFound();
  const g = getGraph();
  const world = worldOf(g);
  const chapters = chaptersInRegion(r.id)
    .map((cid) => g.nodes.get(cid))
    .filter((c): c is Chapter => !!c && c.type === "chapter")
    .sort((a, b) => a.order - b.order);
  const events = allOf<Event>(g, "event")
    .filter((e) => e.place && regionOfPlace(e.place)?.id === r.id)
    .sort((a, b) => (yearOf(a.date) ?? 0) - (yearOf(b.date) ?? 0));
  const wars = events.filter((e) => e.kind === "battle" || e.kind === "siege");
  const others = events.filter((e) => !(e.kind === "battle" || e.kind === "siege"));
  const places = new Map<string, { place: Place; n: number }>();
  for (const e of events) {
    const p = g.nodes.get(e.place!) as Place;
    places.set(p.id, { place: p, n: (places.get(p.id)?.n ?? 0) + 1 });
  }
  const placeList = [...places.values()].sort((a, b) => b.n - a.n || a.place.name.localeCompare(b.place.name));
  // The famous rulers of the houses that ruled here, from the canvas world.
  const rulers = chapters.flatMap((c) => {
    const view = world.chapters.find((x) => x.id === c.id);
    return (view ? [...view.trees.flatMap((t) => t.nodes), ...view.lists.flatMap((l) => l.members)] : []).filter((n) => n.role === "emperor" && n.hook).sort((a, b) => (a.year ?? 9999) - (b.year ?? 9999)).slice(0, 4);
  });
  const span = (c: Chapter) => `${yearText(yearOf(c.from))} – ${yearText(yearOf(c.to))}`;
  return (
    <>
    <Navbar current="states" />
    <main className="mx-auto w-full max-w-4xl px-4 py-4 md:px-6 md:py-6">
      <nav className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
        <Link href="/states" className="inline-flex items-center gap-1.5 underline-offset-4 hover:underline">
          <Landmark className="size-4" aria-hidden="true" />
          All states
        </Link>
      </nav>
      <header className="mt-4 grid gap-4 rounded-3xl border border-border bg-card p-5 shadow-[0_1px_2px_rgb(0_0_0/0.05),0_10px_24px_-18px_rgb(0_0_0/0.35)] sm:grid-cols-[1fr_16rem] sm:p-6">
        <div>
          <p className="text-xs font-bold tracking-wider text-muted uppercase">{r.country === "India" ? "State" : r.kind === "country" ? "Country" : `Province · ${r.country}`}</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-balance md:text-4xl">{fullName(r)}</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-fg/85">
            {chapters.length} {chapters.length === 1 ? "house" : "houses"} ruled in {nowIn(r)}, {wars.length} {wars.length === 1 ? "war was" : "wars were"} fought here, and {placeList.length} {placeList.length === 1 ? "place" : "places"} on the map {placeList.length === 1 ? "is" : "are"} here. Today&apos;s borders, not theirs.
          </p>
        </div>
        <div className="overflow-hidden rounded-2xl border border-border">
          <RegionMap counts={{ [r.id]: 1 }} highlight={r.id} compact />
        </div>
      </header>

      {chapters.length > 0 && (
        <section className="mt-6">
          <h2 className="flex items-center gap-2 text-[11px] font-bold tracking-wider text-muted uppercase">
            <Crown className="size-3.5" aria-hidden="true" />
            Who ruled here
          </h2>
          <ol className="mt-2 grid gap-2">
            {chapters.map((c) => {
              const tone = chapterTone(c.order);
              return (
                <li key={c.id}>
                  <Link href={`/?focus=${c.id}`} className="block rounded-2xl border p-4 transition-transform hover:-translate-y-px" style={{ background: tone.wash, borderColor: tone.line }}>
                    <span className="block text-[11px] font-bold tracking-wider uppercase" style={{ color: tone.ink }}>{span(c)}</span>
                    <span className="mt-0.5 block text-[17px] leading-tight font-bold tracking-tight" style={{ color: tone.ink }}>{c.title}</span>
                    <span className="mt-1 block text-[13px] leading-snug text-fg/80">{c.hook}</span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {rulers.length > 0 && (
        <section className="mt-6">
          <h2 className="text-[11px] font-bold tracking-wider text-muted uppercase">Rulers to remember</h2>
          <ul className="mt-2 grid gap-1 sm:grid-cols-2">
            {rulers.map((n) => (
              <li key={n.id}>
                <Link href={n.href} className="flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-fg/6">
                  <Portrait src={n.portrait} name={n.name} role={n.role} size={40} />
                  <span className="min-w-0">
                    <span className="block truncate text-[14.5px] leading-tight font-bold">{n.name}</span>
                    <span className="block truncate text-[12px] text-muted">{n.ruled ? n.ruled.replace(/^Ruled\s+/, "ruled ") : n.lived}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {wars.length > 0 && (
        <section className="mt-6">
          <h2 className="flex items-center gap-2 text-[11px] font-bold tracking-wider text-muted uppercase">
            <Swords className="size-3.5 text-bad" aria-hidden="true" />
            Wars fought here
          </h2>
          <ul className="mt-2 divide-y divide-border/60 rounded-2xl border border-border bg-card px-4">
            {wars.map((e) => (
              <li key={e.id} className="py-2.5 text-[14px]">
                <Link href={`/e/${idToSlug(e.id)}`} className="font-semibold underline-offset-4 hover:underline">
                  {e.name}
                </Link>
                <span className="text-muted tabular-nums"> · {formatHDate(e.date)}</span>
                {e.outcome && <span className="block text-[13px] text-fg/80">{e.outcome}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {others.length > 0 && (
        <section className="mt-6">
          <h2 className="text-[11px] font-bold tracking-wider text-muted uppercase">Also here</h2>
          <ul className="mt-2 divide-y divide-border/60 rounded-2xl border border-border bg-card px-4">
            {others.map((e) => (
              <li key={e.id} className="py-2.5 text-[14px]">
                <Link href={`/e/${idToSlug(e.id)}`} className="font-semibold underline-offset-4 hover:underline">
                  {e.name}
                </Link>
                <span className="text-muted tabular-nums"> · {formatHDate(e.date)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {placeList.length > 0 && (
        <section className="mt-6">
          <h2 className="flex items-center gap-2 text-[11px] font-bold tracking-wider text-muted uppercase">
            <MapPin className="size-3.5" aria-hidden="true" />
            Places
          </h2>
          <ul className="mt-2 flex flex-wrap gap-2">
            {placeList.map(({ place, n }) => (
              <li key={place.id} className="rounded-full border border-border bg-card px-3 py-1 text-[13px]">
                {place.name}
                {place.modernName && <span className="text-muted"> (now {place.modernName})</span>}
                <span className="text-muted tabular-nums"> · {n}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[12px] text-muted">
            <Link href="/map" className="text-accent underline-offset-4 hover:underline">See them on the map</Link>
          </p>
        </section>
      )}
    </main>
    </>
  );
}
