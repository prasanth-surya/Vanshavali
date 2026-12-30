import { BookOpen, CalendarDays, Flag, Hourglass, Landmark, MapPin, Network, Pickaxe, Scroll, Skull } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Navbar } from "@/components/navbar";
import { notFound } from "next/navigation";
import { BattleIcon, roleIcon, roleLabel } from "@/components/history-ui";
import { consortWord } from "@/lib/tree/tree";
import { Portrait } from "@/components/portrait";
import { kindCaption, portraitOf } from "@/lib/portraits";
import { roleTone } from "@/lib/tree/tones";
import { SourceList } from "@/components/source-list";
import { MiniMap } from "@/components/mini-map";
import { nowIn, regionOfPlace } from "@/lib/regions";
import { getGraph } from "@/lib/graph";
import { formatHDate } from "@/lib/graph/dates";
import { allOf, eventOf, idToSlug, personOf, slugToId } from "@/lib/graph/queries";
import type { Event } from "@/lib/graph/types";
import { worldOf } from "@/lib/tree/world";
import { asset } from "@/lib/base";

const kinds: Record<Event["kind"], string> = { battle: "Battle", siege: "Siege", treaty: "Treaty", founding: "New city", death: "Death", building: "Built", phase: "Period", find: "Found", artefact: "Object", other: "Event" };
const kindIcons: Record<Event["kind"], typeof Flag> = { battle: Flag, siege: Flag, treaty: Scroll, founding: Landmark, death: Skull, building: Landmark, phase: Hourglass, find: Pickaxe, artefact: BookOpen, other: Flag };

export function generateStaticParams() {
  return allOf<Event>(getGraph(), "event").map((e) => ({ id: idToSlug(e.id) }));
}

export async function generateMetadata({ params }: PageProps<"/e/[id]">): Promise<Metadata> {
  const { id } = await params;
  const e = eventOf(getGraph(), slugToId("e", id));
  if (!e) return {};
  const description = `${formatHDate(e.date)}. ${e.outcome ?? e.summary}`;
  const image = portraitOf(e.id)?.file ?? "/og.png";
  return { title: e.name, description, openGraph: { type: "article", title: e.name, description, images: [image] }, twitter: { card: portraitOf(e.id) ? "summary" : "summary_large_image", title: e.name, description, images: [image] } };
}

export default async function EventPage({ params }: PageProps<"/e/[id]">) {
  const { id } = await params;
  const g = getGraph();
  const e = eventOf(g, slugToId("e", id));
  if (!e) notFound();
  const place = e.place ? g.nodes.get(e.place) : undefined;
  // The sides as the wars page draws them: roles, years, portraits.
  const world = worldOf(g);
  const sides = world.battles.find((b) => b.id === e.id)?.sides ?? [];
  // Wars are red; everything else takes the quiet sand tint.
  const war = e.kind === "battle" || e.kind === "siege";
  const picture = portraitOf(e.id);
  const KindIcon = kindIcons[e.kind];
  const tints = ["border-accent/40 bg-accent/6", "border-bad/40 bg-bad/6", "border-border bg-fg/4"];

  return (
    <>
    <Navbar current="wars" />
    <main className="mx-auto w-full max-w-3xl px-5 py-8 md:py-12">
      <nav className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
        <Link href="/" className="underline-offset-4 hover:underline">
          Vanshavali
        </Link>
        <Link href={war ? `/wars#${idToSlug(e.id)}` : `/?focus=${e.id}`} className="inline-flex items-center gap-1.5 underline-offset-4 hover:underline">
          <Network className="size-4" aria-hidden="true" />
          {war ? "See it with the other wars" : "See it on the canvas"}
        </Link>
      </nav>

      <header className={`mt-6 flex flex-col gap-6 rounded-3xl border p-6 shadow-[0_1px_2px_rgb(0_0_0/0.05),0_10px_24px_-18px_rgb(0_0_0/0.35)] sm:flex-row sm:items-start md:p-8 ${war ? "border-bad/30 bg-[color-mix(in_oklch,var(--bad)_7%,var(--card))]" : "border-person-line bg-person-bg"}`}>
        {picture ? (
          <span className="block size-32 shrink-0 overflow-hidden rounded-3xl bg-fg/5 ring-4 ring-card shadow-[0_12px_32px_-14px_rgb(0_0_0/0.4)] sm:size-40">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={asset(picture.file)} alt={e.name} className="size-full object-cover" />
          </span>
        ) : (
          <span className={`grid size-24 shrink-0 place-items-center rounded-full ring-4 ring-card shadow-[0_12px_32px_-14px_rgb(0_0_0/0.4)] sm:size-32 ${war ? "bg-bad/12 text-bad" : "bg-person-line text-person-ink"}`}>
            {war ? <BattleIcon className="size-12 sm:size-16" /> : <KindIcon className="size-12 sm:size-16" aria-hidden="true" />}
          </span>
        )}
        <div className="min-w-0 flex-1">
        <span className={`inline-flex items-center gap-1.5 rounded-full border bg-card/70 px-3 py-1 text-xs font-bold tracking-wider uppercase ${war ? "border-bad/30 text-bad" : "border-person-line text-person-ink"}`}>
          {war ? <BattleIcon className="size-3.5" /> : <KindIcon className="size-3.5" aria-hidden="true" />}
          {kinds[e.kind]}
        </span>
        <h1 className="mt-3 text-4xl font-bold tracking-tight text-balance md:text-5xl">{e.name}</h1>
        <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 text-sm font-semibold text-fg/80">
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <CalendarDays className="size-4" aria-hidden="true" />
            {formatHDate(e.date)}
            {e.end && ` – ${formatHDate(e.end)}`}
          </span>
          {place?.type === "place" && (
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="size-4" aria-hidden="true" />
              {place.name}
              {place.modernName && ` (now ${place.modernName})`}
            </span>
          )}
        </p>
        </div>
      </header>

      {/* Where it happened, on the map. */}
      {place?.type === "place" && (
        <section className="mt-6 overflow-hidden rounded-3xl border border-border bg-card shadow-[0_1px_2px_rgb(0_0_0/0.05),0_10px_24px_-18px_rgb(0_0_0/0.35)]">
          <MiniMap pins={[{ lat: place.lat, lon: place.lon, label: place.name, war, kind: kinds[e.kind], when: formatHDate(e.date), detail: place.modernName ? `Now ${place.modernName}` : undefined }]} frame={false} zoom />
          <p className="flex items-center justify-between gap-3 px-5 py-2.5 text-[13px] text-muted">
            <span className="inline-flex flex-wrap items-center gap-x-1.5">
              <MapPin className="size-4" aria-hidden="true" />
              {place.name}
              {place.modernName && ` (now ${place.modernName})`}
              {regionOfPlace(place.id) && (
                <>
                  {" · in "}
                  <Link href={`/s/${regionOfPlace(place.id)!.id}`} className="underline-offset-4 hover:underline">
                    {nowIn(regionOfPlace(place.id)!)}
                  </Link>
                </>
              )}
            </span>
            <Link href="/map" className="font-semibold text-accent underline-offset-4 hover:underline">
              All places
            </Link>
          </p>
        </section>
      )}

      {e.outcome && (
        <section className="mt-5 flex gap-3 rounded-2xl bg-bad/8 px-5 py-4">
          <Flag className="mt-0.5 size-5 shrink-0 text-bad" aria-hidden="true" />
          <p className="text-[17px] leading-relaxed">
            <span className="font-semibold text-bad">Result: </span>
            {e.outcome}
          </p>
        </section>
      )}

      <section className="mt-6">
        <h2 className="text-[11px] font-semibold tracking-wider text-muted uppercase">{war ? "What happened" : "The story"}</h2>
        <p className="mt-2 text-[17px] leading-relaxed">{e.summary}</p>
      </section>

      {sides.length > 0 && (
        <section className="mt-8">
          <h2 className="text-[11px] font-semibold tracking-wider text-muted uppercase">Who fought</h2>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            {sides.map((s, i) => (
              <div key={s.label} className={`rounded-2xl border border-dashed p-3 ${tints[i % tints.length]}`}>
                <p className="px-1 text-[11px] font-semibold tracking-wider text-muted uppercase">{s.label}</p>
                <ul className="mt-2 grid gap-2">
                  {s.people.map((f) => {
                    const q = personOf(g, f.id);
                    const tone = roleTone[f.role];
                    const Icon = f.role === "person" ? Flag : roleIcon[f.role];
                    return (
                      <li key={f.id}>
                        <Link href={f.href ?? `/p/${idToSlug(f.id)}`} className={`flex items-center gap-3.5 rounded-2xl border p-3.5 shadow-[0_1px_2px_rgb(0_0_0/0.05),0_10px_24px_-18px_rgb(0_0_0/0.35)] transition-[transform,box-shadow] hover:-translate-y-px hover:shadow-[0_14px_30px_-16px_rgb(0_0_0/0.4)] ${tone.card}`}>
                          <Portrait src={f.portrait} name={f.name} role={f.role} size={56} className={`ml-0.5 ${tone.ring}`} />
                          <span className="min-w-0 flex-1">
                            <span className={`flex items-center gap-1.5 text-[11px] font-bold tracking-[0.08em] uppercase ${tone.ink}`}>
                              {Icon && <Icon className="size-3.5" aria-hidden="true" />}
                              {f.role === "person" ? "Commander" : f.role === "emperor" ? (f.rankWord ?? "Emperor") : f.role === "consort" ? consortWord(f.rankWord) : roleLabel[f.role]}
                            </span>
                            <span className="block truncate text-[15px] font-bold leading-tight tracking-tight">{f.name}</span>
                            {q?.epithet && <span className="block truncate text-[12px] font-medium text-fg/75 italic">{q.epithet}</span>}
                            <span className={`block text-[13px] font-semibold tabular-nums ${tone.soft}`}>{f.lived}</span>
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      {e.notes && <p className="mt-8 text-sm text-muted">{e.notes}</p>}
      <SourceList sources={e.sources} references={g.references} subject={e.name} id={e.id} />
      {picture && (
        <p className="mt-3 text-xs text-muted">
          {picture.caption ?? (picture.kind ? kindCaption[picture.kind] : "Picture")}:{" "}
          <a href={picture.page} className="underline decoration-muted/40 underline-offset-4 hover:decoration-fg" rel="noreferrer">
            {picture.title.replace(/^File:/, "")}
          </a>
          {picture.artist && ` by ${picture.artist}`}, {picture.license}, via Wikimedia Commons.
        </p>
      )}
    </main>
    </>
  );
}
