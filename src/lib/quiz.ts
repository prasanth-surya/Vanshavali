// The question bank behind the quiz, built once from the data: who came
// next on a throne, who won a war, which came first, whose child, which
// year, and "who is this" from the one-line hooks. Famous people and the
// wars worth remembering only, so every question is one a student might meet.
import { parseHDate } from "./graph/dates";
import { allOf, emperorOrder, idToSlug, nameOf, reignsOf } from "./graph/queries";
import type { Event, Graph, Person, Polity, Reign } from "./graph/types";
import { rulerWordFor } from "./tree/tree";
import { warCards } from "./tree/warmap";
import { buildWars } from "./tree/wars";
import { chapterFor, famousOf, worldOf } from "./tree/world";

export type QuestionKind = "next" | "winner" | "first" | "parent" | "year" | "who";
export type Question = {
  id: string;
  kind: QuestionKind;
  q: string;
  options: string[];
  answer: number; // index into options
  why: string; // the line to remember, shown after answering
  href: string; // the page to read on
  chapter: string; // chapter id
};
export type QuizChapter = { id: string; title: string; order: number };
export type Quiz = { questions: Question[]; chapters: QuizChapter[] };

const yearOf = (d?: { value: string; precision: string }) => (d ? (parseHDate(d as never)?.year ?? undefined) : undefined);
const yearText = (y: number) => (y < 0 ? `${-y} BCE` : `${y}`);
// "the Battle of Panipat", but "Siraj takes Calcutta" stands on its own.
const titled = (name: string) => (/^(First |Second |Third |Fourth |Great )?(Battle|Battles|Siege|War|Wars|Sack|Fall|Capture|Conquest|Revolt|Mutiny|Rising)\b/.test(name) ? `the ${name}` : `“${name}”`);
const fought = (name: string) => (titled(name).startsWith("the") ? "was fought" : "happened");
// "Emperor of the Mughal Empire", "Nawab of Awadh".
const ofThe = (name: string) => (/Empire|Sultanate|Kingdom|Confederacy|Company|Nawabs|Dynasty|Republic/.test(name) ? `the ${name}` : name);
// A fixed shuffle, so the same data always builds the same bank.
const mulberry = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const shuffle = <T,>(xs: T[], rnd: () => number) => {
  const a = xs.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const pickOthers = <T,>(pool: T[], n: number, rnd: () => number, skip: (x: T) => boolean) => shuffle(pool.filter((x) => !skip(x)), rnd).slice(0, n);

export function buildQuiz(g: Graph): Quiz {
  const rnd = mulberry(1947);
  const world = worldOf(g);
  const famous = famousOf(g);
  const people = new Map(allOf<Person>(g, "person").map((p) => [p.id, p]));
  const polities = new Map([...g.nodes.values()].filter((n): n is Polity => n.type === "polity").map((p) => [p.id, p]));
  // Wars sit in the chapter the wars page gives them; people in their own box.
  const warChapter = new Map(warCards(buildWars(g, world)).map((c) => [c.id, c.chapter]));
  const chapterOf = (id: string) => warChapter.get(id) ?? chapterFor(world, id)?.id ?? "";
  const out: Question[] = [];
  const place = (options: string[], right: string) => {
    const opts = shuffle([right, ...options.filter((o) => o !== right)], rnd);
    return { options: opts, answer: opts.indexOf(right) };
  };

  // 1. Who came next on the throne.
  const reigns = [...g.nodes.values()].filter((n): n is Reign => n.type === "reign" && !n.coRule);
  const byPolity = new Map<string, Reign[]>();
  for (const r of reigns) byPolity.set(r.polity, [...(byPolity.get(r.polity) ?? []), r]);
  for (const [polityId, rs] of byPolity) {
    if (rs.length < 4) continue;
    const polity = polities.get(polityId);
    const order = emperorOrder(g, polityId);
    const line = [...order.entries()].sort((a, b) => a[1] - b[1]).map(([id]) => id);
    const word = polity?.rulerWord ?? (/empire/i.test(polity?.name ?? "") ? "Emperor" : "King");
    for (let i = 0; i + 1 < line.length; i++) {
      const a = people.get(line[i]);
      const b = people.get(line[i + 1]);
      if (!a || !b || (!famous.has(a.id) && !famous.has(b.id))) continue;
      const others = pickOthers(line, 3, rnd, (id) => id === a.id || id === b.id).map((id) => nameOf(g, id));
      if (others.length < 2) continue;
      const bReign = reignsOf(g, b.id).find((r) => r.polity === polityId);
      const when = bReign ? `${yearText(yearOf(bReign.start) ?? 0)} – ${yearText(yearOf(bReign.end) ?? 0)}` : "";
      out.push({ id: `next:${a.id}`, kind: "next", q: `Who came after ${a.name} as ${rulerWordFor(word, b.gender)} of ${ofThe(nameOf(g, polityId))}?`, ...place(others, b.name), why: `${b.name} followed ${a.name}${when ? `, ruling ${when}` : ""}.${b.hook ? ` ${b.hook}` : ""}`, href: `/p/${idToSlug(b.id)}`, chapter: chapterOf(b.id) || chapterOf(a.id) });
    }
  }

  // Wars worth remembering, with their sides by name.
  const wars = allOf<Event>(g, "event").filter((e) => (e.kind === "battle" || e.kind === "siege") && e.significance >= 2);
  const sidesOf = (e: Event) => {
    const keys = [...new Set(g.edges.filter((x) => x.type === "fought_in" && x.to === e.id).map((x) => x.side ?? x.from))];
    if (e.against) keys.push(e.against);
    for (const w of e.winners ?? []) if (!keys.includes(w)) keys.push(w);
    return keys.map((k) => ({ key: k, label: nameOf(g, k) }));
  };
  // Wrong answers come from the same chapter's wars first, so they sound plausible.
  const sideLabelsBy = new Map<string, string[]>();
  for (const e of wars) sideLabelsBy.set(chapterOf(e.id), [...new Set([...(sideLabelsBy.get(chapterOf(e.id)) ?? []), ...sidesOf(e).map((s) => s.label)])]);
  const allSideLabels = [...new Set(wars.flatMap((e) => sidesOf(e).map((s) => s.label)))];
  // 2. Who won.
  for (const e of wars) {
    const sides = sidesOf(e);
    if (sides.length < 2 || !e.winners?.length) continue;
    const winner = sides.find((s) => e.winners!.includes(s.key));
    if (!winner) continue;
    const labels = sides.map((s) => s.label);
    const near = pickOthers(sideLabelsBy.get(chapterOf(e.id)) ?? [], 4 - labels.length, rnd, (l) => labels.includes(l));
    const fill = [...near, ...pickOthers(allSideLabels, 4 - labels.length - near.length, rnd, (l) => labels.includes(l) || near.includes(l))];
    const y = yearOf(e.date);
    out.push({ id: `winner:${e.id}`, kind: "winner", q: `Who won ${titled(e.name)}${y !== undefined ? ` (${yearText(y)})` : ""}?`, ...place([...labels, ...fill], winner.label), why: e.outcome ?? e.summary, href: `/e/${idToSlug(e.id)}`, chapter: chapterOf(e.id) });
  }
  // 3. Which came first (two big wars of one chapter, at least five years apart).
  const top = wars.filter((e) => e.significance === 3 && yearOf(e.date) !== undefined);
  const topByChapter = new Map<string, Event[]>();
  for (const e of top) topByChapter.set(chapterOf(e.id), [...(topByChapter.get(chapterOf(e.id)) ?? []), e]);
  for (const [ch, es] of topByChapter) {
    const pairs: [Event, Event][] = [];
    for (let i = 0; i < es.length; i++) for (let j = i + 1; j < es.length; j++) if (Math.abs(yearOf(es[i].date)! - yearOf(es[j].date)!) >= 5) pairs.push([es[i], es[j]]);
    for (const [a, b] of shuffle(pairs, rnd).slice(0, 6)) {
      const first = yearOf(a.date)! < yearOf(b.date)! ? a : b;
      const second = first === a ? b : a;
      out.push({ id: `first:${a.id}:${b.id}`, kind: "first", q: "Which came first?", ...place([a.name, b.name], first.name), why: `${titled(first.name)[0].toUpperCase()}${titled(first.name).slice(1)} ${fought(first.name)} in ${yearText(yearOf(first.date)!)}, ${titled(second.name)} in ${yearText(yearOf(second.date)!)}.`, href: `/e/${idToSlug(first.id)}`, chapter: ch });
    }
  }
  // 4. Whose child.
  const famousPeople = [...people.values()].filter((p) => famous.has(p.id));
  for (const e of g.edges) {
    if (e.type !== "child_of" || e.kind === "tradition") continue;
    const child = people.get(e.from);
    const parent = people.get(e.to);
    if (!child || !parent || !famous.has(child.id) || !famous.has(parent.id)) continue;
    const ch = chapterOf(child.id);
    const pool = famousPeople.filter((p) => chapterOf(p.id) === ch && p.gender === parent.gender);
    const others = pickOthers(pool, 3, rnd, (p) => p.id === parent.id || p.id === child.id).map((p) => p.name);
    if (others.length < 3) continue;
    const word = parent.gender === "f" ? "mother" : parent.gender === "m" ? "father" : "parent";
    out.push({ id: `parent:${child.id}:${parent.id}`, kind: "parent", q: `Who was ${child.name}'s ${word}?`, ...place(others, parent.name), why: `${parent.name} was ${child.name}'s ${word}.${parent.hook ? ` ${parent.hook}` : ""}`, href: `/p/${idToSlug(parent.id)}`, chapter: ch });
  }
  // 5. Which year.
  for (const e of top) {
    const y = yearOf(e.date)!;
    const years = new Set<number>([y]);
    let guard = 0;
    while (years.size < 4 && guard++ < 40) {
      const d = (Math.floor(rnd() * 6) + 1) * (y < 0 ? 20 : 10) * (rnd() < 0.5 ? -1 : 1);
      years.add(y + d);
    }
    out.push({ id: `year:${e.id}`, kind: "year", q: `In which year ${fought(e.name) === "was fought" ? "was" : "did"} ${titled(e.name)}${fought(e.name) === "was fought" ? " fought" : " happen"}?`, ...place([...years].map(yearText), yearText(y)), why: e.outcome ?? e.summary, href: `/e/${idToSlug(e.id)}`, chapter: chapterOf(e.id) });
  }
  // 6. Who is this.
  for (const p of famousPeople) {
    if (!p.hook) continue;
    const first = p.name.split(" ")[0];
    if (first.length > 3 && p.hook.includes(first)) continue;
    const ch = chapterOf(p.id);
    const pool = famousPeople.filter((x) => chapterOf(x.id) === ch);
    const others = pickOthers(pool, 3, rnd, (x) => x.id === p.id).map((x) => x.name);
    if (others.length < 3) continue;
    const lived = [yearOf(p.born), yearOf(p.died)];
    out.push({ id: `who:${p.id}`, kind: "who", q: `Who is this? ${p.hook}`, ...place(others, p.name), why: `${p.name}${p.epithet ? `, ${p.epithet}` : ""}${lived[0] !== undefined || lived[1] !== undefined ? ` (${lived[0] !== undefined ? yearText(lived[0]) : "NA"} – ${lived[1] !== undefined ? yearText(lived[1]) : "NA"})` : ""}.`, href: `/p/${idToSlug(p.id)}`, chapter: ch });
  }

  const chapters: QuizChapter[] = world.chapters.map((c) => ({ id: c.id, title: c.title, order: c.order })).sort((a, b) => a.order - b.order);
  return { questions: out, chapters };
}

