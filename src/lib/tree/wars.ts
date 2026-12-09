// The wars view: every battle and siege as a two-sided card, grouped by
// chapter and, where the data says so, by series (the three battles of
// Panipat, the two Anglo-Sikh wars). Built once at build time; the page
// is plain DOM, not a second canvas.
import { compareHDates, formatHDate, parseHDate } from "../graph/dates";
import { idToSlug, nameOf, participantsOf } from "../graph/queries";
import type { Event, Graph } from "../graph/types";
import { yearSpan, type Fighter } from "./tree";
import { chapterFor, type World } from "./world";

export type Result = "won" | "lost" | "draw";

export type WarSide = { key: string; label: string; people: Fighter[]; result?: Result };
export type WarCard = {
  id: string;
  slug: string;
  name: string;
  kind: "battle" | "siege";
  year: number;
  when: string;
  place?: string;
  sides: WarSide[]; // the sides with cards first, in the order the data names them; then label-only sides
  outcome?: string;
  summary: string;
  href: string;
  chapter: string;
  top: boolean; // one of the wars to remember (significance 3): the famous-only view keeps these
  series?: { title: string; n: number; of: number };
};
export type WarGroup = { kind: "series"; title: string; of: number; years: string; wars: WarCard[] } | { kind: "one"; war: WarCard };
export type WarPeriod = { id: string; title: string; years: string; order: number; groups: WarGroup[]; count: number };
export type WarsView = { periods: WarPeriod[]; count: number };

const labelOf = (g: Graph, key: string) => (key.includes(":") ? nameOf(g, key) : key);

export function buildWars(g: Graph, world: World): WarsView {
  const fighters = new Map<string, Fighter>();
  for (const b of world.battles) for (const s of b.sides) for (const f of s.people) fighters.set(f.id, { ...f, href: f.href ?? `/p/${idToSlug(f.id)}` });
  const fighter = (id: string): Fighter => fighters.get(id) ?? { id, name: nameOf(g, id), href: `/p/${idToSlug(id)}`, role: "person", lived: "NA" };

  const events = [...g.nodes.values()]
    .filter((n): n is Event & { kind: "battle" | "siege" } => n.type === "event" && (n.kind === "battle" || n.kind === "siege"))
    .sort((a, b) => compareHDates(a.date, b.date));
  // Where a war sits: its own lane, else the chapter of the first fighter
  // who sits in a family tree (Pratap's Mewar, not Man Singh's row of
  // Akbar's men), else any fighter's chapter, else the chapter whose
  // years hold it.
  const inTree = new Set(world.chapters.flatMap((c) => c.trees.flatMap((t) => t.nodes.map((n) => n.id))));
  const chapterOfWar = (e: Event, people: string[]) => {
    const own = chapterFor(world, e.id)?.id ?? people.filter((p) => inTree.has(p)).map((p) => world.chapterOf[p]).find(Boolean) ?? people.map((p) => world.chapterOf[p]).find(Boolean);
    if (own) return own;
    const year = parseHDate(e.date)?.year ?? 0;
    const inSpan = world.chapters.filter((c) => c.span[0] <= year && year <= c.span[1]).sort((a, b) => a.span[1] - a.span[0] - (b.span[1] - b.span[0]));
    return (inSpan[0] ?? world.chapters[0]).id;
  };
  const cards: WarCard[] = events.map((e) => {
    const named = participantsOf(g, e.id);
    const sides: WarSide[] = named.map(({ side, people }) => ({ key: side || people[0], label: side ? labelOf(g, side) : "Took part", people: people.map(fighter) }));
    // A winner with no cards, then the named other side, each as a side of its own.
    for (const w of e.winners ?? []) if (w !== e.against && !sides.some((s) => s.key === w)) sides.push({ key: w, label: labelOf(g, w), people: [] });
    if (e.against && !sides.some((s) => s.key === e.against)) sides.push({ key: e.against, label: e.against, people: [] });
    for (const s of sides) s.result = !e.winners ? undefined : e.winners.length === 0 ? "draw" : e.winners.includes(s.key) ? "won" : "lost";
    const place = e.place ? g.nodes.get(e.place) : undefined;
    return {
      id: e.id,
      slug: idToSlug(e.id),
      name: e.name,
      kind: e.kind,
      year: parseHDate(e.date)?.year ?? 0,
      when: e.end ? `${formatHDate(e.date)} – ${formatHDate(e.end)}` : formatHDate(e.date),
      place: place && "name" in place ? place.name : undefined,
      sides,
      outcome: e.outcome,
      summary: e.summary,
      href: `/e/${idToSlug(e.id)}`,
      chapter: chapterOfWar(e, named.flatMap((s) => s.people)),
      top: e.significance === 3,
      series: e.series ? { title: e.series.title, n: e.series.n, of: e.series.of ?? Math.max(...events.filter((x) => x.series?.title === e.series!.title).map((x) => x.series!.n)) } : undefined,
    };
  });

  // Groups: a series is told once, in the chapter of its first war.
  const byChapter = new Map<string, WarGroup[]>();
  const seriesSeen = new Map<string, WarGroup & { kind: "series" }>();
  const dateOf = new Map(events.map((e) => [e.id, e.date]));
  for (const c of cards) {
    if (!c.series) {
      byChapter.set(c.chapter, [...(byChapter.get(c.chapter) ?? []), { kind: "one", war: c }]);
      continue;
    }
    let s = seriesSeen.get(c.series.title);
    if (!s) {
      s = { kind: "series", title: c.series.title, of: c.series.of, years: "", wars: [] };
      seriesSeen.set(c.series.title, s);
      byChapter.set(c.chapter, [...(byChapter.get(c.chapter) ?? []), s]);
    }
    s.wars.push(c);
  }
  for (const s of seriesSeen.values()) s.years = yearSpan(dateOf.get(s.wars[0].id), dateOf.get(s.wars[s.wars.length - 1].id));
  const firstYear = (gr: WarGroup) => (gr.kind === "series" ? gr.wars[0].year : gr.war.year);
  const periods: WarPeriod[] = world.chapters
    .filter((c) => byChapter.has(c.id))
    .map((c) => {
      const groups = (byChapter.get(c.id) ?? []).sort((a, b) => firstYear(a) - firstYear(b));
      return { id: c.id, title: c.title, years: c.years, order: c.order, groups, count: groups.reduce((n, gr) => n + (gr.kind === "series" ? gr.wars.length : 1), 0) };
    });
  return { periods, count: cards.length };
}
