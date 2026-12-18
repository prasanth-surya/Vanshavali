// Who counts as famous, for the "Famous only" view: a score from the
// pulled signals (school books weigh most, then Wikipedia languages, page
// views and Pantheon), hard keeps that no score may drop (each throne's
// founder and best-known ruler, whoever fought a top war, whoever two
// school books name, hand overrides), then the rest filled by score up to
// a budget, with a cap per throne so one big family does not take it all.
import { compareHDates } from "../graph/dates";
import type { Event, Graph, Person, Reign } from "../graph/types";
import type { Signal } from "../importance";

export type FamousOptions = { budget?: number; perThrone?: number };
const FAMOUS_BUDGET = 200;
const PER_THRONE = 6;
// Only a throne with this many reigns gets its founder and best-known ruler
// kept outright; a short-lived or tiny throne's rulers compete by score.
const KEEPS_FROM_REIGNS = 4;

const persons = (g: Graph) => [...g.nodes.values()].filter((n): n is Person => n.type === "person");

function zscores(xs: number[]): number[] {
  const mean = xs.reduce((s, x) => s + x, 0) / (xs.length || 1);
  const sd = Math.sqrt(xs.reduce((s, x) => s + (x - mean) ** 2, 0) / (xs.length || 1)) || 1;
  return xs.map((x) => (x - mean) / sd);
}

// School books first: a name in two NCERT books outweighs any page views.
export function scoreOf(g: Graph, signals: Record<string, Signal>): Map<string, number> {
  const people = persons(g);
  const s = (p: Person) => signals[p.id] ?? {};
  const hpis = people.map((p) => s(p).hpi).filter((h): h is number => h !== undefined);
  const hpiFloor = hpis.length ? Math.min(...hpis) : 0;
  const links = zscores(people.map((p) => Math.log1p(s(p).sitelinks ?? 0)));
  const views = zscores(people.map((p) => Math.log1p(s(p).views ?? 0)));
  const hpi = zscores(people.map((p) => s(p).hpi ?? hpiFloor));
  const school = zscores(
    people.map((p) => {
      const n = s(p).ncert;
      const books = n?.books.length ?? 0;
      return (books >= 2 ? 2 : books) + 0.5 * Math.log2(1 + (n?.mentions ?? 0));
    }),
  );
  return new Map(people.map((p, i) => [p.id, 0.25 * links[i] + 0.2 * views[i] + 0.15 * hpi[i] + 0.4 * school[i]]));
}

export function famousSet(g: Graph, signals: Record<string, Signal>, opts: FamousOptions = {}): Set<string> {
  const budget = opts.budget ?? FAMOUS_BUDGET;
  const perThrone = opts.perThrone ?? PER_THRONE;
  const people = persons(g);
  const score = scoreOf(g, signals);
  const hidden = new Set(people.filter((p) => p.famous === false).map((p) => p.id));
  const keep = new Set<string>();
  const add = (id: string) => {
    if (!hidden.has(id) && g.nodes.get(id)?.type === "person") keep.add(id);
  };

  // Each throne's founder and best-known ruler.
  const reigns = [...g.nodes.values()].filter((n): n is Reign => n.type === "reign").sort((a, b) => compareHDates(a.start, b.start));
  const throneOf = new Map<string, string>();
  const rulersOf = new Map<string, string[]>();
  for (const r of reigns) {
    if (!throneOf.has(r.person)) throneOf.set(r.person, r.polity);
    const list = rulersOf.get(r.polity) ?? [];
    if (!list.includes(r.person)) list.push(r.person);
    rulersOf.set(r.polity, list);
  }
  for (const rulers of rulersOf.values()) {
    if (rulers.length < KEEPS_FROM_REIGNS) continue;
    const founder = rulers.find((id) => !hidden.has(id));
    if (founder) add(founder);
    const peak = rulers.filter((id) => !hidden.has(id)).sort((a, b) => (score.get(b) ?? 0) - (score.get(a) ?? 0))[0];
    if (peak) add(peak);
  }
  // Whoever led a side in one of the big wars (the first fighter the data
  // names for that side, as the war cards do); the other commanders compete by score.
  const big = new Set([...g.nodes.values()].filter((n): n is Event => n.type === "event" && (n.kind === "battle" || n.kind === "siege") && n.significance === 3).map((e) => e.id));
  const led = new Set<string>();
  for (const e of g.edges) {
    if (e.type !== "fought_in" || !big.has(e.to)) continue;
    const side = `${e.to}|${e.side ?? e.from}`;
    if (led.has(side)) continue;
    led.add(side);
    add(e.from);
  }
  // Whoever two school books name, whoever the whole world knows (Pantheon
  // index 70 and up: Mumtaz Mahal), and whoever the data says to keep.
  for (const p of people) {
    if ((signals[p.id]?.ncert?.books.length ?? 0) >= 2) add(p.id);
    if ((signals[p.id]?.hpi ?? 0) >= 70) add(p.id);
    if (p.famous === true) add(p.id);
  }
  // Fill by score, a few per throne at most.
  const perThroneCount = new Map<string, number>();
  for (const id of keep) {
    const t = throneOf.get(id);
    if (t) perThroneCount.set(t, (perThroneCount.get(t) ?? 0) + 1);
  }
  const rest = people
    .filter((p) => !keep.has(p.id) && !hidden.has(p.id))
    .sort((a, b) => (score.get(b.id) ?? 0) - (score.get(a.id) ?? 0));
  for (const p of rest) {
    if (keep.size >= budget) break;
    const t = throneOf.get(p.id);
    if (t && (perThroneCount.get(t) ?? 0) >= perThrone) continue;
    keep.add(p.id);
    if (t) perThroneCount.set(t, (perThroneCount.get(t) ?? 0) + 1);
  }
  return keep;
}
