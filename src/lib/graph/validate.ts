// validateGraph lists what is wrong with a graph: malformed records,
// broken references, unsourced facts, dates at the wrong precision,
// impossible lives, overlapping reigns, and records that disagree with
// each other. Errors block a build; warnings are for curation.

import { compareHDates, parseHDate } from "./dates";
import type { Certainty, EdgeType, EventKind, Graph, HDate, Node, NodeType, Person, Precision, Reign, Source } from "./types";

export type Problem = { level: "error" | "warn"; id?: string; message: string };

const idRe = /^[a-z]+:[a-z0-9]+(?:-[a-z0-9]+)*$/;
const certainties: Certainty[] = ["attested", "estimated", "disputed", "legendary"];
const precisions: Precision[] = ["day", "month", "year", "decade", "century"];
const eventKinds: EventKind[] = ["battle", "siege", "treaty", "founding", "death", "building", "phase", "find", "artefact", "other"];
const placeKinds = ["city", "fort", "battlefield", "region", "site"];
const required: Record<NodeType, string[]> = {
  person: ["name"],
  dynasty: ["name"],
  polity: ["name"],
  reign: ["person", "polity", "start", "end"],
  event: ["kind", "name", "date", "summary", "significance"],
  place: ["name", "lat", "lon", "kind"],
  chapter: ["title", "order", "from", "to", "hook", "shape"],
};
// What each edge type may connect: [from types, to types].
const any: NodeType[] = ["person", "dynasty", "polity", "reign", "event", "place"];
const edgeEnds: Record<EdgeType, [NodeType[], NodeType[]]> = {
  child_of: [["person"], ["person"]],
  spouse_of: [["person"], ["person"]],
  succeeded_by: [["person"], ["person"]],
  member_of: [["person"], ["dynasty"]],
  fought_in: [["person", "polity"], ["event"]],
  happened_at: [["event"], ["place"]],
  caused: [["event"], ["event"]],
  related_to: [any, any],
};

// An estimated date may be off by this much before a rule fires.
const toleranceYears = 2;
// A child may be born this long after its father's death.
const posthumousYears = 1;

export function validateGraph(g: Graph): Problem[] {
  const out: Problem[] = [];
  const error = (message: string, id?: string) => out.push({ level: "error", id, message });
  const warn = (message: string, id?: string) => out.push({ level: "warn", id, message });
  const exists = (id: string | undefined, owner: string) => {
    if (id !== undefined && !g.nodes.has(id)) error(`${id} does not exist`, owner);
  };
  const tier = (sources: Source[]) => Math.min(...sources.map((s) => g.references[s.ref]?.tier ?? 4));
  const checkSources = (sources: Source[] | undefined, owner: string) => {
    if (!Array.isArray(sources) || sources.length === 0) {
      error("no sources", owner);
      return;
    }
    for (const s of sources) if (!g.references[s.ref]) error(`unknown reference ${s.ref}`, owner);
  };
  const checkDate = (d: HDate | undefined, field: string, owner: string, sources: Source[]) => {
    if (!d) return;
    if (typeof d !== "object" || typeof d.value !== "string") {
      error(`${field}: not a date object`, owner);
      return;
    }
    if (!precisions.includes(d.precision)) error(`${field}: precision ${d.precision} is not one of ${precisions.join(", ")}`, owner);
    if (!certainties.includes(d.certainty)) error(`${field}: certainty ${d.certainty} is not one of ${certainties.join(", ")}`, owner);
    if (!parseHDate(d)) error(`${field}: ${d.value} is not a ${d.precision}`, owner);
    for (const a of d.alternatives ?? []) {
      if (!precisions.some((p) => parseHDate({ value: a.value, precision: p, certainty: "attested" }))) error(`${field}: alternative ${a.value} is not a date`, owner);
    }
    if (d.certainty === "attested" && Array.isArray(sources) && sources.length > 0 && tier(sources) === 4) error("attested date with only tier-4 sources", owner);
  };
  const ordered = (a: HDate | undefined, b: HDate | undefined, message: string, owner: string) => {
    if (a && b && parseHDate(a) && parseHDate(b) && compareHDates(a, b) > 0) error(message, owner);
  };

  function checkNode(n: Node) {
    if (typeof n.id !== "string" || !idRe.test(n.id)) error("id must be type:slug", n.id);
    else if (!n.id.startsWith(n.type + ":")) error(`id prefix does not match type ${n.type}`, n.id);
    if (/-q\d+(?:-|$)/.test(n.id)) error("id contains a Wikidata id", n.id);
    if (!(n.type in required)) {
      error(`unknown type ${n.type}`, n.id);
      return;
    }
    for (const f of required[n.type]) if ((n as unknown as Record<string, unknown>)[f] === undefined) error(`${f} is required`, n.id);
    if ("name" in n && typeof n.name === "string" && /^Q\d+$/.test(n.name)) error("name is a Wikidata id", n.id);
    checkSources(n.sources, n.id);
    for (const [field, d] of datesOf(n)) checkDate(d, field, n.id, n.sources ?? []);

    switch (n.type) {
      case "person":
        ordered(n.born, n.died, "born after died", n.id);
        if (!n.born && !n.died) warn("no dates", n.id);
        break;
      case "dynasty":
        exists(n.parent, n.id);
        ordered(n.founded, n.ended, "founded after ended", n.id);
        break;
      case "polity":
        exists(n.dynasty, n.id);
        ordered(n.from, n.to, "from after to", n.id);
        for (const c of n.capitals ?? []) exists(c.place, n.id);
        break;
      case "reign":
        exists(n.person, n.id);
        exists(n.polity, n.id);
        ordered(n.start, n.end, "start after end", n.id);
        break;
      case "event":
        if (!eventKinds.includes(n.kind)) error(`kind ${n.kind} is not one of ${eventKinds.join(", ")}`, n.id);
        if (![1, 2, 3].includes(n.significance)) error("significance must be 1, 2 or 3", n.id);
        exists(n.place, n.id);
        ordered(n.date, n.end, "date after end", n.id);
        if (!n.place) warn("no place", n.id);
        if (n.series) {
          if (!n.series.title || !Number.isInteger(n.series.n) || n.series.n < 1) error("series needs a title and a number from 1", n.id);
          else if (n.series.of !== undefined && n.series.of < n.series.n) error(`series number ${n.series.n} is above its total ${n.series.of}`, n.id);
        }
        if (n.against && n.kind !== "battle" && n.kind !== "siege") error("against belongs on a battle or siege only", n.id);
        if (n.winners?.includes("(the other side)")) error("winners names '(the other side)': name it in `against` and list that", n.id);
        break;
      case "place":
        if (!placeKinds.includes(n.kind)) error(`kind ${n.kind} is not one of ${placeKinds.join(", ")}`, n.id);
        if (typeof n.lat !== "number" || typeof n.lon !== "number" || Math.abs(n.lat) > 90 || Math.abs(n.lon) > 180) error("lat/lon out of range", n.id);
        break;
      case "chapter":
        ordered(n.from, n.to, "from after to", n.id);
        for (const id of n.roots ?? []) exists(id, n.id);
        for (const l of n.lists ?? []) for (const id of l.members) exists(id, n.id);
        for (const l of n.lanes ?? []) for (const id of l.items) exists(id, n.id);
        break;
    }
  }

  for (const n of g.nodes.values()) {
    try {
      checkNode(n);
    } catch (e) {
      error(`could not check: ${e instanceof Error ? e.message : String(e)}`, n.id);
    }
  }

  for (const e of g.edges) {
    const owner = `${e.type} ${e.from} -> ${e.to}`;
    checkSources(e.sources, owner);
    const ends = edgeEnds[e.type];
    if (!ends) {
      error(`unknown edge type ${e.type}`, owner);
      continue;
    }
    if (e.from === e.to) error("edge loops to itself", owner);
    const from = g.nodes.get(e.from);
    const to = g.nodes.get(e.to);
    if (!from) error(`edge from missing ${e.from}`, owner);
    else if (!ends[0].includes(from.type)) error(`${e.type} must start from a ${ends[0].join(" or ")}`, owner);
    if (!to) error(`edge to missing ${e.to}`, owner);
    else if (!ends[1].includes(to.type)) error(`${e.type} must point at a ${ends[1].join(" or ")}`, owner);
    checkDate(e.start, "start", owner, e.sources ?? []);
    checkDate(e.end, "end", owner, e.sources ?? []);
  }

  // Parents: a child is born after the parent and before the parent dies
  // (up to a year later for a father). Estimated dates get a tolerance;
  // dates known only to a decade or century, or legendary ones, are not
  // checked.
  const parentsOf = new Map<string, Person[]>();
  for (const e of g.edges) {
    if (e.type !== "child_of") continue;
    const child = g.nodes.get(e.from);
    const parent = g.nodes.get(e.to);
    if (child?.type !== "person" || parent?.type !== "person") continue;
    parentsOf.set(child.id, [...(parentsOf.get(child.id) ?? []), parent]);
    if (!child.born || !usable(child.born)) continue;
    const slack = (d: HDate) => (d.certainty === "attested" ? 0 : toleranceYears);
    if (parent.born && usable(parent.born) && yearsBetween(parent.born, child.born) < -(slack(child.born) + slack(parent.born))) {
      error(`born before parent ${parent.id}`, child.id);
    }
    if (parent.died && usable(parent.died)) {
      const allowed = slack(child.born) + slack(parent.died) + (parent.gender === "m" ? posthumousYears : 0);
      if (yearsBetween(parent.died, child.born) > allowed) error(`born after parent ${parent.id} died`, child.id);
    }
  }
  for (const [child, parents] of parentsOf) {
    const mothers = parents.filter((p) => p.gender === "f").length;
    const fathers = parents.filter((p) => p.gender === "m").length;
    if (mothers > 1) warn(`has ${mothers} mothers`, child);
    if (fathers > 1) warn(`has ${fathers} fathers`, child);
  }

  // Reigns of one polity must not overlap unless marked as co-rule.
  const reigns = [...g.nodes.values()].filter((n): n is Reign => n.type === "reign");
  for (let i = 0; i < reigns.length; i++) {
    for (let j = i + 1; j < reigns.length; j++) {
      const a = reigns[i];
      const b = reigns[j];
      if (a.polity !== b.polity || a.coRule || b.coRule) continue;
      if (compareHDates(a.start, b.end) < 0 && compareHDates(b.start, a.end) < 0) error(`overlaps ${b.id}`, a.id);
    }
  }
  for (const r of reigns) {
    const polity = g.nodes.get(r.polity);
    if (polity?.type === "polity" && polity.dynasty) {
      const member = g.edges.some((e) => e.type === "member_of" && e.from === r.person && e.to === polity.dynasty);
      if (!member) warn(`ruler is not member_of ${polity.dynasty}`, r.id);
    }
    const ruler = g.nodes.get(r.person);
    if (r.ended === "death" && ruler?.type === "person" && ruler.died && parseHDate(r.end) && parseHDate(ruler.died) && compareHDates(r.end, ruler.died) !== 0) {
      warn("ended by death but the ruler died on a different date", r.id);
    }
  }

  // Nobody fights after dying.
  // A winner is a side someone fought on, the named other side, or a plain
  // label for a side with no cards; anything else is probably a typo.
  const sidesOf = new Map<string, Set<string>>();
  for (const e of g.edges) if (e.type === "fought_in") sidesOf.set(e.to, (sidesOf.get(e.to) ?? new Set()).add(e.side ?? e.from));
  for (const n of g.nodes.values()) {
    if (n.type !== "event" || !n.winners) continue;
    // A war with no fighter cards at all names both sides as labels.
    const sides = sidesOf.get(n.id);
    if (!sides) continue;
    for (const w of n.winners) if (w !== n.against && !sides.has(w) && !w.startsWith("(")) warn(`winner "${w}" is not a side anyone fought on`, n.id);
  }
  // A side written as a label when a polity of that name exists splits one
  // power across two names on the wars page.
  const polityByName = new Map([...g.nodes.values()].filter((n) => n.type === "polity").map((n) => [n.name, n.id]));
  for (const e of g.edges) if (e.type === "fought_in" && e.side && !e.side.includes(":") && polityByName.has(e.side)) warn(`side "${e.side}" should be ${polityByName.get(e.side)}`, e.to);
  for (const e of g.edges) {
    if (e.type !== "fought_in") continue;
    const p = g.nodes.get(e.from);
    const ev = g.nodes.get(e.to);
    if (p?.type === "person" && ev?.type === "event" && p.died && usable(p.died) && parseHDate(ev.date) && compareHDates(p.died, ev.date) < 0) {
      warn(`fought in ${ev.id} after dying`, p.id);
    }
  }

  const orders = new Map<number, string>();
  for (const n of g.nodes.values()) {
    if (n.type !== "chapter") continue;
    if (orders.has(n.order)) error(`chapter order ${n.order} used twice`, n.id);
    orders.set(n.order, n.id);
  }
  return out;
}

// usable: precise enough and certain enough to catch an impossibility.
function usable(d: HDate): boolean {
  return d.certainty !== "legendary" && d.precision !== "decade" && d.precision !== "century" && parseHDate(d) !== null;
}

// yearsBetween is b minus a in years, to the day where both have days.
function yearsBetween(a: HDate, b: HDate): number {
  const pa = parseHDate(a)!;
  const pb = parseHDate(b)!;
  return pb.year - pa.year + ((pb.month ?? 6) - (pa.month ?? 6)) / 12 + ((pb.day ?? 15) - (pa.day ?? 15)) / 365;
}

function datesOf(n: Node): [string, HDate | undefined][] {
  switch (n.type) {
    case "person":
      return [["born", n.born], ["died", n.died]];
    case "dynasty":
      return [["founded", n.founded], ["ended", n.ended]];
    case "polity":
      return [["from", n.from], ["to", n.to], ...(n.capitals ?? []).flatMap((c, i): [string, HDate | undefined][] => [[`capitals[${i}].from`, c.from], [`capitals[${i}].to`, c.to]])];
    case "reign":
      return [["start", n.start], ["end", n.end]];
    case "event":
      return [["date", n.date], ["end", n.end]];
    default:
      return [];
  }
}
