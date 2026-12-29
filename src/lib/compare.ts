// The facts behind "Compare two rulers": one compact card per famous
// person, built once at build time and shipped to the compare page.
import { formatHDate, parseHDate } from "./graph/dates";
import { allOf, battlesOf, emperorOrder, idToSlug, nameOf, reignsOf, relatives } from "./graph/queries";
import type { Graph, Person, Polity } from "./graph/types";
import { portraitOf } from "./portraits";
import { rulerWordFor, type Role } from "./tree/tree";
import { chapterFor, famousOf, worldOf } from "./tree/world";

export type FactWar = { id: string; name: string; year: number; result?: "won" | "lost" | "draw"; href: string };
export type Fact = {
  id: string;
  slug: string;
  name: string;
  epithet?: string;
  otherNames?: string[];
  portrait?: string;
  role: Role;
  chapter: string; // the chapter's title
  chapterOrder: number;
  lived: string;
  born?: number;
  died?: number;
  years?: number; // years lived, when both dates are known
  throne?: string; // "Mughal Empire"
  rankWord?: string; // Emperor, Sultan, King
  nth?: number; // their number in the line
  ruled?: string; // "1556 – 1605"
  reign?: [number, number]; // first and last year on a throne
  reignYears?: number;
  children: number;
  wives: number;
  wars: FactWar[];
  hook?: string;
  href: string;
};

const yearOf = (d?: { value: string; precision: string }) => (d ? (parseHDate(d as never)?.year ?? undefined) : undefined);
const span = (a?: number, b?: number) => (a === undefined || b === undefined ? undefined : Math.max(0, b - a));
const yearText = (y?: number) => (y === undefined ? "NA" : y < 0 ? `${-y} BCE` : `${y}`);

export function buildFacts(g: Graph): Fact[] {
  const world = worldOf(g);
  const famous = famousOf(g);
  const polities = new Map([...g.nodes.values()].filter((n): n is Polity => n.type === "polity").map((p) => [p.id, p]));
  const orders = new Map<string, Map<string, number>>();
  const orderOf = (polity: string) => {
    let o = orders.get(polity);
    if (!o) orders.set(polity, (o = emperorOrder(g, polity)));
    return o;
  };
  const out: Fact[] = [];
  for (const p of allOf<Person>(g, "person")) {
    if (!famous.has(p.id)) continue;
    const reigns = reignsOf(g, p.id);
    const main = reigns.find((r) => !r.coRule) ?? reigns[0];
    const polity = main ? polities.get(main.polity) : undefined;
    const rankWord = main ? rulerWordFor(polity?.rulerWord ?? (/empire/i.test(polity?.name ?? "") ? "Emperor" : "King"), p.gender) : undefined;
    const nth = main && polity?.numbered !== false ? orderOf(main.polity).get(p.id) : undefined;
    const kin = relatives(g, p.id);
    const born = yearOf(p.born);
    const died = yearOf(p.died);
    const first = reigns.length ? Math.min(...reigns.map((r) => yearOf(r.start) ?? 9999)) : undefined;
    const last = reigns.length ? Math.max(...reigns.map((r) => yearOf(r.end) ?? -9999)) : undefined;
    const wars: FactWar[] = battlesOf(g, p.id).map(({ event, edge }) => ({
      id: event.id,
      name: event.name,
      year: yearOf(event.date) ?? 0,
      result: !event.winners ? undefined : event.winners.length === 0 ? "draw" : edge.side && event.winners.includes(edge.side) ? "won" : "lost",
      href: `/e/${idToSlug(event.id)}`,
    }));
    const chapter = chapterFor(world, p.id);
    const role: Role = reigns.length ? "emperor" : p.gender === "f" ? "princess" : p.gender === "m" ? "prince" : "person";
    out.push({
      id: p.id,
      slug: idToSlug(p.id),
      name: p.name,
      epithet: p.epithet,
      otherNames: p.otherNames,
      portrait: portraitOf(p.id)?.file,
      role,
      chapter: chapter?.title ?? "",
      chapterOrder: chapter?.order ?? 99,
      lived: `${born !== undefined ? yearText(born) : "NA"} – ${died !== undefined ? yearText(died) : "NA"}`,
      born,
      died,
      years: span(born, died),
      throne: polity ? nameOf(g, polity.id) : undefined,
      rankWord,
      nth,
      ruled: main ? `${formatHDate(main.start)} – ${formatHDate(main.end)}` : undefined,
      reign: first !== undefined && last !== undefined && first < 9000 && last > -9000 ? [first, last] : undefined,
      reignYears: first !== undefined && last !== undefined && first < 9000 && last > -9000 ? Math.max(0, last - first) : undefined,
      children: kin.children.length,
      wives: kin.spouses.length,
      wars,
      hook: p.hook,
      href: `/p/${idToSlug(p.id)}`,
    });
  }
  return out.sort((a, b) => a.chapterOrder - b.chapterOrder || (a.born ?? a.died ?? 0) - (b.born ?? b.died ?? 0));
}
