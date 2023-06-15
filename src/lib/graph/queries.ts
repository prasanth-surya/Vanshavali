// Read-side helpers over the graph, used by the pages.

import { compareHDates, parseHDate } from "./dates";
import type { Edge, Event, Graph, HDate, Person, Reign } from "./types";

export const slugToId = (route: "p" | "e", slug: string) => `${route === "p" ? "person" : "event"}:${slug}`;
export const idToSlug = (id: string) => id.slice(id.indexOf(":") + 1);

export function personOf(g: Graph, id: string): Person | undefined {
  const n = g.nodes.get(id);
  return n?.type === "person" ? n : undefined;
}

export function eventOf(g: Graph, id: string): Event | undefined {
  const n = g.nodes.get(id);
  return n?.type === "event" ? n : undefined;
}

export function reignsOf(g: Graph, personId: string): Reign[] {
  return [...g.nodes.values()]
    .filter((n): n is Reign => n.type === "reign" && n.person === personId)
    .sort((a, b) => compareHDates(a.start, b.start));
}

export function relatives(g: Graph, personId: string): { parents: string[]; spouses: string[]; children: string[] } {
  const parents: string[] = [];
  const spouses: string[] = [];
  const children: string[] = [];
  for (const e of g.edges) {
    if (e.type === "child_of" && e.from === personId) parents.push(e.to);
    if (e.type === "child_of" && e.to === personId) children.push(e.from);
    if (e.type === "spouse_of" && e.from === personId) spouses.push(e.to);
    if (e.type === "spouse_of" && e.to === personId) spouses.push(e.from);
  }
  return { parents, spouses, children };
}

export function battlesOf(g: Graph, personId: string): { event: Event; edge: Edge }[] {
  return g.edges
    .filter((e) => e.type === "fought_in" && e.from === personId)
    .flatMap((edge) => {
      const event = eventOf(g, edge.to);
      return event ? [{ event, edge }] : [];
    })
    .sort((a, b) => compareHDates(a.event.date, b.event.date));
}

export function participantsOf(g: Graph, eventId: string): { side: string; people: string[] }[] {
  const sides = new Map<string, string[]>();
  for (const e of g.edges) {
    if (e.type !== "fought_in" || e.to !== eventId) continue;
    const side = e.side ?? "";
    sides.set(side, [...(sides.get(side) ?? []), e.from]);
  }
  return [...sides.entries()].map(([side, people]) => ({ side, people }));
}

export function allOf<T extends Event | Person>(g: Graph, type: T["type"]): T[] {
  return [...g.nodes.values()].filter((n): n is T => n.type === type);
}

// nameOf gives a readable name for any node id, or the id itself.
export function nameOf(g: Graph, id: string): string {
  const n = g.nodes.get(id);
  if (!n) return id;
  return "name" in n ? n.name : "title" in n ? n.title : id;
}

// emperorOrder numbers a polity's rulers by first accession, leaving out
// rival claimants (co-rule), as school lists do: Babur 1, Humayun 2, ...
export function emperorOrder(g: Graph, polityId = "polity:mughal-empire"): Map<string, number> {
  const out = new Map<string, number>();
  const reigns = [...g.nodes.values()]
    .filter((n): n is Reign => n.type === "reign" && n.polity === polityId && !n.coRule)
    .sort((a, b) => compareHDates(a.start, b.start));
  for (const r of reigns) if (!out.has(r.person)) out.set(r.person, out.size + 1);
  return out;
}

// succession is who ruled the polity just before and just after a ruler.
export function succession(g: Graph, personId: string, polityId?: string): { before?: Person; after?: Person } {
  const order = emperorOrder(g, polityId);
  const n = order.get(personId);
  if (!n) return {};
  const at = (k: number) => {
    const id = [...order.entries()].find(([, v]) => v === k)?.[0];
    return id ? personOf(g, id) : undefined;
  };
  return { before: at(n - 1), after: at(n + 1) };
}

// yearsBetween counts whole years between two dates, for "ruled 49 years".
export function yearsBetween(a: HDate | undefined, b: HDate | undefined): number | null {
  const pa = a && parseHDate(a);
  const pb = b && parseHDate(b);
  if (!pa || !pb) return null;
  return pb.year - pa.year - ((pb.month ?? 6) < (pa.month ?? 6) || ((pb.month ?? 6) === (pa.month ?? 6) && (pb.day ?? 15) < (pa.day ?? 15)) ? 1 : 0);
}
