import { Landmark } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Navbar } from "@/components/navbar";
import { RegionMap } from "@/components/region-map";
import { getGraph } from "@/lib/graph";
import { allOf } from "@/lib/graph/queries";
import type { Event } from "@/lib/graph/types";
import { chaptersInRegion, regionOfPlace, regions } from "@/lib/regions";

export const metadata: Metadata = {
  title: "History by state",
  description: "Indian history state by state: who ruled in what is now each state, the wars fought there, and the places that saw them.",
};

// The states index: a map of today's states shaded by how much happened
// there, and the list under it. Each opens the state's own page.
export default function StatesPage() {
  const g = getGraph();
  const events = allOf<Event>(g, "event").filter((e) => e.place);
  const count = new Map<string, number>();
  for (const e of events) {
    const r = regionOfPlace(e.place!);
    if (r) count.set(r.id, (count.get(r.id) ?? 0) + 1);
  }
  const rows = regions
    .map((r) => ({ r, events: count.get(r.id) ?? 0, houses: chaptersInRegion(r.id).length }))
    .filter((x) => x.events || x.houses)
    .sort((a, b) => b.events - a.events || b.houses - a.houses || a.r.name.localeCompare(b.r.name));
  return (
    <>
    <Navbar current="states" />
    <main className="mx-auto w-full max-w-5xl px-4 py-4 md:px-6 md:py-6">
      <header className="rounded-2xl border border-border bg-card p-4 shadow-[0_8px_24px_-12px_rgb(0_0_0/0.4)] sm:p-5">
        <p className="text-xs text-muted">Vanshavali · the history of India</p>
        <h1 className="mt-0.5 flex items-center gap-2 text-lg font-semibold tracking-tight">
          <Landmark className="size-5 text-accent" aria-hidden="true" />
          History by state
        </h1>
        <p className="mt-3 text-[13px] text-muted">
          The same story sorted by where you live: who ruled in what is now each state, the wars fought there, and the places. Borders are today&apos;s; the kingdoms did not know them. Darker means more happened there. Tap a state.
        </p>
      </header>
      <section className="mt-3 overflow-hidden rounded-2xl border border-border bg-card shadow-[0_8px_24px_-12px_rgb(0_0_0/0.4)]">
        <RegionMap counts={Object.fromEntries(rows.map((x) => [x.r.id, x.events]))} />
      </section>
      <section className="mt-3 rounded-2xl border border-border bg-card p-4 shadow-[0_8px_24px_-12px_rgb(0_0_0/0.4)] sm:p-5">
        <ol className="grid grid-cols-[minmax(0,1fr)] gap-x-6 gap-y-1 sm:grid-cols-[repeat(2,minmax(0,1fr))] md:grid-cols-[repeat(3,minmax(0,1fr))]">
          {rows.map(({ r, events: n, houses }) => (
            <li key={r.id} className="min-w-0 border-b border-border/60 last:border-0">
              <Link href={`/s/${r.id}`} className="flex items-baseline justify-between gap-3 rounded-lg px-1 py-2 text-[14px] transition-colors hover:bg-fg/6">
                <span className="min-w-0 truncate font-semibold">
                  {r.name}
                  {r.country !== "India" && r.kind !== "country" && <span className="font-normal text-muted"> · {r.country}</span>}
                </span>
                <span className="shrink-0 text-[12px] text-muted tabular-nums">
                  {houses} {houses === 1 ? "house" : "houses"} · {n} {n === 1 ? "event" : "events"}
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </section>
    </main>
    </>
  );
}
