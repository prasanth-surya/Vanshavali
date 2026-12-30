import { getGraph } from "@/lib/graph";
import { parseHDate } from "@/lib/graph/dates";
import { allOf, idToSlug, reignsOf } from "@/lib/graph/queries";
import type { Chapter, Event, Person } from "@/lib/graph/types";
import { yearSpan } from "@/lib/tree/tree";

// Everything the navbar's search can find, as one JSON file written at
// build time: people, wars and chapters, each with where to go. The
// canvases have richer lists of their own; the other pages fetch this.
export const dynamic = "force-static";

export function GET() {
  const g = getGraph();
  const year = (d?: Event["date"]) => (d ? parseHDate(d)?.year : undefined);
  const yearText = (y?: number) => (y === undefined ? "" : y < 0 ? `${-y} BCE` : `${y}`);
  const people = allOf<Person>(g, "person").map((p) => {
    const r = reignsOf(g, p.id)[0];
    return { id: p.id, name: p.name, otherNames: [...(p.otherNames ?? []), ...(p.epithet ? [p.epithet] : [])], note: r ? `ruled ${yearText(year(r.start))} – ${yearText(year(r.end))}` : yearSpan(p.born, p.died), kind: "person" as const, href: `/p/${idToSlug(p.id)}` };
  });
  const wars = allOf<Event>(g, "event")
    .filter((e) => e.kind === "battle" || e.kind === "siege")
    .map((e) => ({ id: e.id, name: e.name, note: yearText(year(e.date)), kind: "war" as const, href: `/wars#${idToSlug(e.id)}` }));
  const chapters = [...g.nodes.values()]
    .filter((n): n is Chapter => n.type === "chapter")
    .sort((a, b) => a.order - b.order)
    .map((c) => ({ id: c.id, title: c.title, years: `${yearText(year(c.from))} – ${yearText(year(c.to))}`, order: c.order, href: `/?focus=${c.id}` }));
  return Response.json({ items: [...people, ...wars, ...chapters.map((c) => ({ id: c.id, name: c.title, note: c.years, kind: "chapter" as const, href: c.href }))], chapters });
}
