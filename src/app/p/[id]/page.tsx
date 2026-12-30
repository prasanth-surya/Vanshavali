import { Lightbulb, Network, Swords, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Navbar } from "@/components/navbar";
import { notFound } from "next/navigation";
import { BattleIcon, ordinal, ReignBar, RoleBadge, StatTile, type Role } from "@/components/history-ui";
import { SourceList } from "@/components/source-list";
import { Portrait } from "@/components/portrait";
import { kindCaption, portraitOf } from "@/lib/portraits";
import { getGraph } from "@/lib/graph";
import { formatHDate, parseHDate } from "@/lib/graph/dates";
import { allOf, battlesOf, emperorOrder, idToSlug, nameOf, personOf, reignsOf, relatives, slugToId, succession, yearsBetween } from "@/lib/graph/queries";
import type { Graph, Person } from "@/lib/graph/types";
import { buildTree, consortWord, rulerWordFor } from "@/lib/tree/tree";
import { chapterFor, rowWord, worldOf } from "@/lib/tree/world";
import { MiniTree } from "@/app/_tree/mini-tree";
import { roleTone } from "@/lib/tree/tones";

export function generateStaticParams() {
  return allOf<Person>(getGraph(), "person").map((p) => ({ id: idToSlug(p.id) }));
}

export async function generateMetadata({ params }: PageProps<"/p/[id]">): Promise<Metadata> {
  const { id } = await params;
  const p = personOf(getGraph(), slugToId("p", id));
  if (!p) return {};
  const title = `${p.name}${p.epithet ? `, ${p.epithet}` : ""}`;
  const description = p.hook ?? p.name;
  // The share picture is their portrait when Commons has one, else the site's own.
  const image = portraitOf(p.id)?.file ?? "/og.png";
  return { title, description, openGraph: { type: "profile", title, description, images: [image] }, twitter: { card: portraitOf(p.id) ? "summary" : "summary_large_image", title, description, images: [image] } };
}

const yr = (d?: { value: string }) => (d ? (parseHDate(d as never)?.year ?? null) : null);
// A year as people say it: 1556, or 261 BCE.
const showYear = (y: number | null) => (y === null ? "NA" : y < 0 ? `${-y} BCE` : `${y}`);

function roleOf(g: Graph, p: Person, order: Map<string, number>): Role {
  if (order.has(p.id) || reignsOf(g, p.id).length) return "emperor";
  const marriedToRuler = g.edges.some((e) => e.type === "spouse_of" && (e.from === p.id || e.to === p.id) && order.has(e.from === p.id ? e.to : e.from));
  if (marriedToRuler) return "consort";
  // Prince or princess only when a parent, spouse or child sat on a throne; a general or a freedom fighter is a plain person.
  const royalKin = g.edges.some((e) => (e.type === "child_of" || e.type === "spouse_of") && (e.from === p.id || e.to === p.id) && reignsOf(g, e.from === p.id ? e.to : e.from).length > 0);
  if (!royalKin) return "person";
  if (p.gender === "f") return "princess";
  if (p.gender === "m") return "prince";
  return "person";
}

export default async function PersonPage({ params }: PageProps<"/p/[id]">) {
  const { id } = await params;
  const g = getGraph();
  const p = personOf(g, slugToId("p", id));
  if (!p) notFound();

  const world = worldOf(g);
  const chapter = chapterFor(world, p.id);
  const reigns = reignsOf(g, p.id);
  // Rulers are numbered within their own throne: 3rd Mughal emperor, 3rd Maurya king.
  const polity = reigns[0]?.polity;
  const order = polity ? emperorOrder(g, polity) : new Map<string, number>();
  // A throne the data holds only part of is not numbered: "13th Queen" would mislead.
  const seat = polity ? g.nodes.get(polity) : undefined;
  const n = seat?.type === "polity" && seat.numbered === false ? undefined : order.get(p.id);
  const role = roleOf(g, p, order);
  const kin = relatives(g, p.id);
  const battles = battlesOf(g, p.id);
  const { before, after } = polity ? succession(g, p.id, polity) : {};
  const polityName = polity ? nameOf(g, polity) : "";
  // Sultans where the throne says so; else emperors of an empire, kings of a kingdom.
  const throne = polity ? g.nodes.get(polity) : undefined;
  const rulerWord = rulerWordFor((throne?.type === "polity" && throne.rulerWord) || (/empire/i.test(polityName) ? "Emperor" : "King"), p.gender);
  const ruledYears = reigns.length ? reigns.reduce((sum, r) => sum + (yearsBetween(r.start, r.end) ?? 0), 0) : null;
  const lived = yearsBetween(p.born, p.died);
  const portrait = portraitOf(p.id);
  // The reign bar spans the person's chapter.
  const span: [number, number] = chapter ? chapter.span : [yr(p.born) ?? 0, yr(p.died) ?? 0];
  const label = "flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-muted uppercase";
  // The person's own family, drawn like the home page.
  const family = kin.parents.length + kin.spouses.length + kin.children.length > 0 ? buildTree(g, p.id, "ego") : null;
  const tone = roleTone[role];

  return (
    <>
    <Navbar current="people" />
    <main className="mx-auto w-full max-w-3xl px-5 py-8 md:py-12">
      <nav className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
        <Link href="/" className="underline-offset-4 hover:underline">
          Vanshavali
        </Link>
        <Link href={`/?focus=${p.id}`} className="inline-flex items-center gap-1.5 underline-offset-4 hover:underline">
          <Network className="size-4" aria-hidden="true" />
          See in the family tree
        </Link>
      </nav>

      <header className={`mt-6 flex flex-col gap-6 rounded-3xl border p-6 shadow-[0_1px_2px_rgb(0_0_0/0.05),0_10px_24px_-18px_rgb(0_0_0/0.35)] sm:flex-row sm:items-start md:p-8 ${tone.card}`}>
        <Portrait src={portrait?.file} name={p.name} role={role} size={144} className={`ring-4 shadow-[0_12px_32px_-14px_rgb(0_0_0/0.5)] ${tone.ring}`} />
        <div className="min-w-0 flex-1">
        <RoleBadge role={role} text={n ? `${ordinal(n)} ${rulerWord}` : role === "emperor" ? rulerWord : role === "person" ? (rowWord(world, p.id) ?? "Person") : role === "consort" ? consortWord(family?.nodes.find((x) => x.id === p.id)?.rankWord, p.gender) : undefined} />
        <h1 className="mt-3 text-4xl font-bold tracking-tight text-balance md:text-5xl">{p.name}</h1>
        {p.epithet && <p className="mt-1 text-xl text-fg/80 italic">{p.epithet}</p>}
        <p className={`mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm tabular-nums ${tone.soft}`}>
          {(p.born || p.died) && (
            <span>
              Lived {p.born ? formatHDate(p.born) : "NA"} – {p.died ? formatHDate(p.died) : "NA"}
            </span>
          )}
          {reigns.map((r) => (
            <span key={r.id} className="font-semibold text-fg">
              Ruled {formatHDate(r.start)} – {formatHDate(r.end)}
            </span>
          ))}
        </p>
        {p.otherNames && p.otherNames.length > 0 && <p className="mt-2 text-sm text-muted">Also called {p.otherNames.join(", ")}</p>}
        </div>
      </header>

      {p.hook && (
        <section className="mt-5 flex gap-3 rounded-2xl bg-accent/10 px-5 py-4">
          <Lightbulb className="mt-0.5 size-5 shrink-0 text-accent" aria-hidden="true" />
          <p className="text-[17px] leading-relaxed">
            <span className="font-semibold text-accent">Remember: </span>
            {p.hook}
          </p>
        </section>
      )}

      <section className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        {ruledYears !== null && <StatTile value={`${ruledYears}`} label={ruledYears === 1 ? "year on the throne" : "years on the throne"} />}
        {n && <StatTile value={ordinal(n)} label={`${polityName} ${rulerWord.toLowerCase()}`} />}
        {lived !== null && <StatTile value={`${lived}`} label="years lived" />}
        {kin.children.length > 0 && <StatTile value={`${kin.children.length}`} label={kin.children.length === 1 ? "child" : "children"} />}
        {battles.length > 0 && <StatTile value={`${battles.length}`} label={battles.length === 1 ? "war" : "wars"} />}
      </section>

      {(yr(p.born) || reigns.length > 0) && (
        <section className="mt-5">
          <ReignBar
            from={span[0]}
            to={span[1]}
            life={yr(p.born) && yr(p.died) ? [yr(p.born)!, yr(p.died)!] : undefined}
            reign={reigns.length ? [yr(reigns[0].start)!, yr(reigns[reigns.length - 1].end)!] : undefined}
          />
        </section>
      )}

      {(before || after) && (
        <section className="mt-8">
          <h2 className={label}>Before and after</h2>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            {[
              { who: before, word: "Before" },
              { who: after, word: "After" },
            ].map(({ who, word }) =>
              who ? (
                <Link key={word} href={`/p/${idToSlug(who.id)}`} className={`flex items-center gap-3.5 rounded-2xl border p-4 transition-[transform,box-shadow] hover:-translate-y-px hover:shadow-[0_14px_30px_-16px_rgb(0_0_0/0.4)] ${roleTone.emperor.card}`}>
                  <Portrait src={portraitOf(who.id)?.file} name={who.name} role="emperor" size={56} className={roleTone.emperor.ring} />
                  <span className="min-w-0">
                    <span className={`block text-[11px] font-bold tracking-wider uppercase ${roleTone.emperor.ink}`}>{word}</span>
                    <span className="block truncate text-lg font-bold">{who.name}</span>
                    {who.epithet && <span className="block truncate text-sm text-fg/75 italic">{who.epithet}</span>}
                    <span className={`block text-sm font-semibold tabular-nums ${roleTone.emperor.soft}`}>{reignsOf(g, who.id).map((r) => `Ruled ${showYear(yr(r.start))} – ${showYear(yr(r.end))}`).join(", ")}</span>
                  </span>
                </Link>
              ) : (
                <div key={word} className="rounded-2xl border border-dashed border-border p-4 text-sm text-muted">
                  {word === "Before" ? `The first ${rulerWord.toLowerCase()}` : `The last ${rulerWord.toLowerCase()}`}
                </div>
              ),
            )}
          </div>
        </section>
      )}

      {family && (
        <section className="mt-8">
          <h2 className={label}>
            <Users className="size-3.5" aria-hidden="true" /> Family
          </h2>
          <p className="mt-1 mb-3 text-sm text-muted">Parents above, children below. Click a card to open that person. Drag to move, use the buttons to zoom.</p>
          <MiniTree tree={family} focus={p.id} />
        </section>
      )}

      {battles.length > 0 && (
        <section className="mt-8">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className={label}>
              <Swords className="size-3.5" aria-hidden="true" /> Wars
            </h2>
            <Link href={`/wars?who=${p.id}`} className="text-sm font-medium underline decoration-muted/40 underline-offset-4 hover:decoration-fg">
              See them with the other wars
            </Link>
          </div>
          <ul className="mt-2 grid gap-2">
            {battles.map(({ event, edge }) => (
              <li key={event.id}>
                <Link href={`/e/${idToSlug(event.id)}`} className="flex gap-3 rounded-2xl border border-bad/25 bg-card p-4 transition-colors hover:border-bad/60">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-bad/10 text-bad">
                    <BattleIcon />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-semibold">{event.name}</span>
                    <span className="block text-sm text-muted">
                      {formatHDate(event.date)}
                      {edge.side && ` · for ${nameOf(g, edge.side)}`}
                    </span>
                    {event.outcome && <span className="mt-1 block text-sm">{event.outcome}</span>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {p.notes && <p className="mt-8 text-sm text-muted">{p.notes}</p>}
      <SourceList sources={p.sources} references={g.references} subject={p.name} id={p.id} />
      {portrait && (
        <p className="mt-3 text-xs text-muted">
          {portrait.caption ?? (portrait.kind ? kindCaption[portrait.kind] : "Picture")}:{" "}
          <a href={portrait.page} className="underline decoration-muted/40 underline-offset-4 hover:decoration-fg" rel="noreferrer">
            {portrait.title.replace(/^File:/, "")}
          </a>
          {portrait.artist && ` by ${portrait.artist}`}, {portrait.license}, via Wikimedia Commons.
        </p>
      )}
    </main>
    </>
  );
}
