import { ordinal } from "@/components/history-ui";
import { consortWord, type TreeNode } from "./tree";
import type { CanvasWorld, EventCard } from "./world";

// A guided walk through one chapter: its people and wars in the order they
// happened, one stop at a time. Built from the canvas world that is on
// screen, so the famous-only canvas gives the short tour and the full
// canvas the long one.
export type TourStep = {
  key: string;
  kind: "chapter" | "person" | "war" | "event";
  focus: string; // the card to fly to and light up (the chapter box for the opening stop)
  year: number;
  kicker: string; // "3rd Emperor · ruled 1556 – 1605", "War · 1526"
  title: string;
  text: string;
  href?: string;
  portrait?: string;
};

const roleWord: Record<TreeNode["role"], string> = { emperor: "Emperor", consort: "Empress", prince: "Prince", princess: "Princess", person: "Family" };
// The words under a name in a list: "3rd Emperor", "Queen", "General".
export const rankOf = (n: TreeNode) =>
  n.role === "emperor" ? `${n.order ? `${ordinal(n.order)} ` : ""}${n.rankWord ?? "Emperor"}` : n.role === "consort" ? (n.roleWord ?? consortWord(n.rankWord, n.gender)) : (n.role === "person" && n.roleWord) || roleWord[n.role];

// The year in a war's date as the card shows it: "21 Apr 1526", "c. 261 BCE".
export const yearOfWhen = (when: string) => {
  const m = when.match(/(\d+)\s*(BCE)?\s*$/);
  return m ? (m[2] ? -Number(m[1]) : Number(m[1])) : NaN;
};
const yearText = (y: number) => (y < 0 ? `${-y} BCE` : `${y}`);
const yearsOf = (s: string) => s.match(/\d+(?: BCE)?/g)?.map((x) => (x.endsWith("BCE") ? -parseInt(x) : parseInt(x))) ?? [];

// What to say about someone with no line to remember them by: the plain facts.
function factsOf(n: TreeNode) {
  const bits: string[] = [];
  if (n.ruled) {
    const ys = yearsOf(n.ruled);
    const len = ys.length === 2 ? ys[1] - ys[0] : 0;
    bits.push(len > 0 ? `Ruled ${len} ${len === 1 ? "year" : "years"}` : n.ruled);
  } else if (n.lived) bits.push(`Lived ${n.lived}`);
  if (n.parents.length) bits.push(`${n.gender === "f" ? "daughter" : "son"} of ${n.parents.map((p) => p.name).join(" and ")}`);
  if (n.children.length) bits.push(`${n.children.length} ${n.children.length === 1 ? "child" : "children"}`);
  if (n.battles.length) bits.push(`${n.battles.length} ${n.battles.length === 1 ? "war" : "wars"}`);
  return bits.join(" · ") + ".";
}

// Where someone stands in the story: a ruler by the year they took the
// throne; anyone else by their first war, else their birth.
const yearOf = (n: TreeNode) => (n.role === "emperor" ? n.year : undefined) ?? n.battles.map((b) => yearOfWhen(b.when)).find((y) => !Number.isNaN(y)) ?? n.year ?? n.span?.[0] ?? 9999;
const sorted = (a: TreeNode, b: TreeNode) => yearOf(a) - yearOf(b) || a.y - b.y || a.x - b.x;

export function buildTour(world: CanvasWorld, chapterId: string, short: boolean): TourStep[] {
  const ch = world.chapters.find((c) => c.id === chapterId);
  if (!ch) return [];
  const steps: TourStep[] = [{ key: ch.id, kind: "chapter", focus: ch.id, year: ch.span[0], kicker: ch.years, title: ch.title, text: ch.hook }];
  // The people: on the short tour the rulers and whoever led a big war; on
  // the long one every ruler and everyone with a line to remember.
  const here = world.people.filter((n) => world.chapterOf[n.id] === chapterId && !n.connector);
  const people = here.filter((n) => (short ? n.role === "emperor" || n.battles.some((b) => b.big) : n.role === "emperor" || n.hook)).sort(sorted);
  for (const n of people) {
    steps.push({ key: n.id, kind: "person", focus: n.id, year: yearOf(n) === 9999 ? ch.span[0] : yearOf(n), kicker: `${rankOf(n)} · ${n.ruled ? n.ruled.replace(/^Ruled\s+/, "ruled ") : n.lived}`, title: n.name, text: n.hook ?? (n.epithet ? `${n.epithet}. ${factsOf(n)}` : factsOf(n)), href: n.href, portrait: n.portrait });
  }
  // The wars, each once, on the card of the first person here who fought it
  // (the stops' own people first, then anyone else in the chapter).
  const seen = new Set<string>();
  for (const n of [...people, ...here.filter((n) => !people.includes(n)).sort(sorted)])
    for (const b of n.battles) {
      if (seen.has(b.id) || (short && !b.big)) continue;
      seen.add(b.id);
      const y = yearOfWhen(b.when);
      steps.push({ key: b.id, kind: "war", focus: n.id, year: Number.isNaN(y) ? yearOf(n) : y, kicker: `War · ${Number.isNaN(y) ? b.when : yearText(y)}`, title: b.name, text: `${b.against ? `${n.name} against ${b.against}.` : `${n.name} fought here.`}${b.outcome ? ` ${b.outcome}` : ""}`, href: b.href, portrait: n.portrait });
    }
  // Events on a timeline chapter's lanes: treaties, findings, the big moments.
  const events: EventCard[] = world.events.filter((e) => world.chapterOf[e.id] === chapterId);
  for (const e of events) steps.push({ key: e.id, kind: "event", focus: e.id, year: e.year, kicker: `${kindWord[e.kind] ?? "Event"} · ${e.when}`, title: e.name, text: e.outcome ? `${e.summary} ${e.outcome}` : e.summary, href: e.href, portrait: e.image });
  // In the order it happened: a ruler, then the wars of their reign.
  const rest = steps.slice(1).sort((a, b) => a.year - b.year || rank[a.kind] - rank[b.kind]);
  return [steps[0], ...rest];
}
const rank: Record<TourStep["kind"], number> = { chapter: 0, person: 1, war: 2, event: 2 };
const kindWord: Partial<Record<EventCard["kind"], string>> = { battle: "War", siege: "Siege", treaty: "Treaty", founding: "New city", death: "Death", building: "Built", phase: "Period", find: "Found", artefact: "Object", other: "Event" };

// The chapter after this one, for the last stop's "next tour".
export const nextChapter = (world: CanvasWorld, chapterId: string) => {
  const i = world.chapters.findIndex((c) => c.id === chapterId);
  return i >= 0 ? world.chapters[i + 1] : undefined;
};
export const chapterSlug = (id: string) => id.replace(/^chapter:/, "");
