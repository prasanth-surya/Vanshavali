// buildTree lays the dynasty out as a family tree: one card per person in
// the line of descent, generations top to bottom, parents joined to
// children. Spouses, battles and the rest of each person's story go in
// the panel, so the tree itself stays simple enough to read at a glance.

import dagre from "@dagrejs/dagre";
import { compareHDates, formatHDate, parseHDate } from "../graph/dates";
import { idToSlug, nameOf, reignsOf } from "../graph/queries";
import { portraitOf } from "../portraits";
import type { Event, Graph, HDate, Person } from "../graph/types";

export type Role = "emperor" | "consort" | "prince" | "princess" | "person";

// The years someone was alive, from their dates and reigns. A missing end
// is taken as sixty years after the start, a missing start as sixty before the end.
export function lifeSpan(born?: HDate, died?: HDate, reigns: { start: HDate; end: HDate }[] = []): [number, number] | undefined {
  const b = born && parseHDate(born)?.year;
  const d = died && parseHDate(died)?.year;
  const starts = reigns.map((r) => parseHDate(r.start)?.year).filter((y): y is number => y !== undefined);
  const ends = reigns.map((r) => parseHDate(r.end)?.year).filter((y): y is number => y !== undefined);
  const from = b ?? (starts.length ? Math.min(...starts) : undefined);
  const to = d ?? (ends.length ? Math.max(...ends) : undefined);
  if (from === undefined && to === undefined) return undefined;
  return [from ?? (to as number) - 60, to ?? (from as number) + 60];
}
export type Ref = { id: string; name: string; href?: string; note?: string };

export type TreeNode = {
  id: string;
  name: string;
  role: Role;
  lived: string; // "1542 – 1605", from the years only
  portrait?: string; // /portraits/<slug>.jpg when Commons has one
  born?: string; // full date when known, "14 Feb 1483"
  died?: string;
  reigns?: { from: string; to: string }[]; // full dates
  ruled?: string; // "Ruled 1556 – 1605"
  x: number;
  y: number;
  w: number;
  h: number;
  href: string;
  parents: Ref[];
  spouses: Ref[];
  spousesShown: number; // how many spouse cards sit beside this ruler
  children: Ref[];
  battles: BattleRef[];
  hook?: string; // one line to remember them by
  epithet?: string; // the one big idea
  otherNames?: string[]; // other spellings and titles, so the search box finds Khilji as well as Khalji
  order?: number; // 1 for the first emperor, 2 for the second, ...
  rankWord?: string; // "Emperor" for an empire, "King" for a kingdom: what the order counts
  roleWord?: string; // for a person who was never royal: what their row calls them (General, Leader)
  year?: number; // where the card sits on the year axis: the year they came to the throne, else their birth year
  span?: [number, number]; // the years they were alive, as far as the dates say: for the "this year" view
  spouseOf?: string; // for a consort card: the ruler they sit beside
  connector?: boolean; // in the famous-only tree: not famous, kept because they join two famous people
  hiddenKids?: number; // in the famous-only tree: children left out
  hiddenSpouses?: number; // in the famous-only tree: spouses left out
  gk?: boolean; // asked in exams, dropped from today's school books
  gender?: "m" | "f"; // for the words on the card: "+2 more wives"
  notes?: string;
};
// lane staggers the horizontal run of a parent's lines so neighbouring
// families in one row do not share the same height.
// fan gives each child its own starting point along the parent's bottom
// edge (i of n, left to right) and a rank by distance: the farthest child's
// line runs highest, so the lines nest instead of crossing.
export type Fan = { i: number; n: number; rank: number; w: number };
// Childless siblings share a stack: the parent's line reaches the top card
// and each card below hangs off the one above ("stack", via = the parent).
// A second parent elsewhere in the tree is a dashed link across it.
export type Route = "stack" | "link";
// "next" joins a ruler to the next ruler when no family link is recorded.
export type TreeEdge = { id: string; source: string; target: string; kind: "child" | "marriage" | "next"; lane?: number; fan?: Fan; route?: Route; via?: string; tradition?: boolean; adopted?: boolean };

// A battle for the battle view: the two (or more) sides and who fought
// on each. Fighters may be people outside the family tree.
// A person's war, as the card's hover list tells it: when, and against whom.
export type BattleRef = Ref & { when: string; against: string; outcome?: string; big?: boolean }; // big: one of the wars every school book has
export type Fighter = Ref & { role: Role; lived: string; portrait?: string; rankWord?: string };
export type Side = { label: string; people: Fighter[] };
export type BattleView = { id: string; name: string; kind: string; date: string; place?: string; outcome?: string; summary: string; sides: Side[]; href: string };

export type Tree = { nodes: TreeNode[]; edges: TreeEdge[]; root: string };

export const CARD = { w: 250, h: 104, emperorW: 286, emperorH: 124, spouseW: 232, spouseH: 104, gap: 14, moreRow: 34 };
// A ruler's spouse cards sit beside them; past this many, a count stands in.
const SPOUSES_SHOWN = 4;
// house: the root's ancestors and every descendant (the home page).
// ego: one person with their parents, every spouse and their children
// (a person's own page).
export type Scope = "house" | "ego";
const ROOT = "person:babur";
// In a large family, childless siblings stack this many to a column, so
// eight children take four columns, not eight. Small families stay in a row.
const STACK = 2;
const STACK_FROM = 4;
// Spouse cards sit in one row beside the ruler.


// The year as the precision allows: "1483", "1490s", or "15th c." for a
// date only known to the century. Never a fake exact year. BCE years
// carry their era: "326 BCE".
const ordinalOf = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
const yearNumber = (d?: HDate) => (d && parseHDate(d)?.year) ?? null;
const year = (d?: HDate, era = true) => {
  const y = yearNumber(d);
  if (y === null) return "";
  const abs = Math.abs(y);
  const suffix = era && y < 0 ? " BCE" : "";
  if (d!.precision === "century") return `${ordinalOf(Math.floor(abs / 100) + 1)} c.${suffix}`;
  if (d!.precision === "decade") return `${abs}s${suffix}`;
  return `${abs}${suffix}`;
};
// "1542 – 1605", "544 – 492 BCE"; a missing year is "NA", both missing is just "NA".
// What to call a ruler's wife: Empress beside an Emperor, Wife beside a Peshwa, Queen beside any king or sultan.
const feminine: Record<string, string> = { Emperor: "Empress", King: "Queen", Raja: "Rani", Maharaja: "Maharani" };
export const rulerWordFor = (word: string, gender?: string) => (gender === "f" ? (feminine[word] ?? word) : word);

export const consortWord = (rankWord?: string, gender?: string) => (gender === "m" ? "Husband" : rankWord === "Peshwa" || rankWord === "Guru" ? "Wife" : !rankWord || rankWord === "Emperor" ? "Empress" : "Queen");

export const yearSpan = (a?: HDate, b?: HDate) => {
  const ya = yearNumber(a);
  const yb = yearNumber(b);
  if (ya === null && yb === null) return "NA";
  const bothBce = ya !== null && yb !== null && ya < 0 && yb < 0;
  return `${year(a, !bothBce) || "NA"} – ${year(b) || "NA"}`;
};

// mnemonic is the chapter's letters for its first rulers ("BHAJSAB");
// without one no letter badges are made.
// only, when given, prunes the house to the famous: a person stays if they
// are in the set, or if they join two people who are (Humayun between
// Babur and Akbar). Everyone else is left out and counted on the card
// above them.
export function buildTree(g: Graph, rootId = ROOT, scope: Scope = "house", only?: Set<string>): Tree {
  // A ruler's row seats this many spouses; a person's own page seats them all.
  const spouseCap = scope === "ego" ? Infinity : SPOUSES_SHOWN;
  const people = new Map([...g.nodes.values()].filter((n): n is Person => n.type === "person").map((p) => [p.id, p]));
  const up = new Map<string, string[]>();
  const down = new Map<string, string[]>();
  for (const e of g.edges) {
    if (e.type !== "child_of") continue;
    up.set(e.from, [...(up.get(e.from) ?? []), e.to]);
    down.set(e.to, [...(down.get(e.to) ?? []), e.from]);
  }

  // The house is the root's ancestors and every descendant.
  const walk = (start: string, into: Set<string>, links: Map<string, string[]>) => {
    const queue = [start];
    while (queue.length) {
      const id = queue.shift()!;
      if (into.has(id) && id !== start) continue;
      into.add(id);
      for (const next of links.get(id) ?? []) if (!into.has(next)) queue.push(next);
    }
  };
  const houseKeep = new Set<string>();
  walk(rootId, houseKeep, down);
  walk(rootId, houseKeep, up);
  const reignsAll = [...g.nodes.values()].filter((n) => n.type === "reign").sort((a, b) => compareHDates(a.start, b.start));
  const rulers = new Set(reignsAll.map((r) => r.person));
  // Rulers of the house's own thrones whose parents nobody recorded still
  // belong to the house: they hang off the ruler before them.
  const thrones = new Set(reignsAll.filter((r) => houseKeep.has(r.person)).map((r) => r.polity));
  const successions: [string, string][] = [];
  for (const e of g.edges) {
    if (e.type !== "succeeded_by" || !people.has(e.from) || !people.has(e.to)) continue;
    const onThrone = reignsAll.some((r) => r.person === e.to && thrones.has(r.polity));
    if (!onThrone || houseKeep.has(e.to) || (up.get(e.to) ?? []).some((p) => people.has(p))) continue;
    if (houseKeep.has(e.from) || successions.some(([, s]) => s === e.from)) {
      successions.push([e.from, e.to]);
      houseKeep.add(e.to);
      walk(e.to, houseKeep, down);
    }
  }
  // Descendants' other parents (mothers) are not in the tree; their
  // children hang from the royal parent only.
  const keep = new Set<string>();
  if (scope === "house") {
    for (const id of houseKeep) keep.add(id);
    if (only) {
      // Parents for this purpose include the ruler before, where a "next
      // ruler" link stands in for a missing parent.
      const parentsOf = (id: string) => [...(up.get(id) ?? []).filter((x) => houseKeep.has(x)), ...successions.filter(([, b]) => b === id).map(([a]) => a)];
      const childrenOf = (id: string) => [...(down.get(id) ?? []).filter((x) => houseKeep.has(x)), ...successions.filter(([a]) => a === id).map(([, b]) => b)];
      const reaches = (start: string, next: (id: string) => string[]) => {
        const seen = new Set<string>();
        const queue = next(start);
        while (queue.length) {
          const id = queue.shift()!;
          if (seen.has(id)) continue;
          seen.add(id);
          if (only.has(id)) return true;
          queue.push(...next(id));
        }
        return false;
      };
      for (const id of [...keep]) if (!only.has(id) && !(reaches(id, parentsOf) && reaches(id, childrenOf))) keep.delete(id);
    }
  } else {
    keep.add(rootId);
    for (const id of [...(up.get(rootId) ?? []), ...(down.get(rootId) ?? [])]) if (people.has(id)) keep.add(id);
  }
  // A husband and wife who are both in the tree sit side by side: when one
  // of them has no parents in the tree and no children beyond their shared
  // ones, they leave the tree and sit as a spouse card beside the other, on
  // the right. Babur's mother beside his father. A ruler, else the man, stays.
  const demotedTo = new Map<string, string>(); // spouse card -> the card it sits beside
  if (scope === "house")
    for (const e of g.edges) {
      if (e.type !== "spouse_of" || !keep.has(e.from) || !keep.has(e.to)) continue;
      const pair = [e.from, e.to];
      const stays = pair.find((id) => rulers.has(id)) ?? pair.find((id) => people.get(id)?.gender === "m") ?? pair[0];
      const goes = stays === pair[0] ? pair[1] : pair[0];
      if (rulers.has(goes) || goes === rootId) continue;
      const parentsKept = (up.get(goes) ?? []).some((p) => keep.has(p));
      const ownKids = (down.get(goes) ?? []).filter((c) => keep.has(c) && !(down.get(stays) ?? []).includes(c));
      if (parentsKept || ownKids.length) continue;
      keep.delete(goes);
      demotedTo.set(goes, stays);
    }
  // Rulers of the root's own throne, numbered by first accession across
  // the whole throne (so Alauddin is the 13th Sultan of Delhi, not the 2nd
  // Khalji). Rival claimants (co-rule) are not counted, as school lists
  // leave them out. A root with no throne numbers the house's reigns.
  const rootThrones = new Set(reignsAll.filter((r) => r.person === rootId).map((r) => r.polity));
  const house = reignsAll.filter((r) => !r.coRule && (rootThrones.size ? rootThrones.has(r.polity) : houseKeep.has(r.person)));
  const order = new Map<string, number>();
  const unnumbered = (polity: string) => { const t = g.nodes.get(polity); return t?.type === "polity" && t.numbered === false; };
  for (const r of house) if (!order.has(r.person) && !unnumbered(r.polity)) order.set(r.person, order.size + 1);
  // Sultans where the throne says so; else emperors of an empire, kings of a kingdom.
  const wordOf = (polity?: string) => {
    const throne = polity ? g.nodes.get(polity) : undefined;
    const throneName = throne && "name" in throne ? throne.name : "";
    return (throne?.type === "polity" && throne.rulerWord) || (/empire/i.test(throneName) ? "Emperor" : "King");
  };
  const rankWord = wordOf(house[0]?.polity);
  // A ruler of a side throne (Kolhapur beside Satara) keeps their own throne's word.
  // A woman on the throne is an Empress, Queen, Rani or Maharani, unless her
  // throne's own word is used (Razia insisted on Sultan).
  const rankWordOf = (id: string) => rulerWordFor(order.has(id) ? rankWord : wordOf(reignsAll.find((r) => r.person === id && !r.coRule)?.polity ?? house[0]?.polity), people.get(id)?.gender);
  // Spouses seated beside a person: rulers' spouses in the house; on a
  // person's own page, all of that person's spouses.
  const spousesOf = new Map<string, string[]>();
  const hiddenSpouses = new Map<string, number>();
  for (const e of g.edges) {
    if (e.type !== "spouse_of") continue;
    for (const [a, b] of [[e.from, e.to], [e.to, e.from]]) {
      const seats = scope === "ego" ? a === rootId : keep.has(a) && (rulers.has(a) || demotedTo.get(b) === a);
      if (!seats || keep.has(b) || !people.has(b)) continue;
      if (only && !only.has(b)) hiddenSpouses.set(a, (hiddenSpouses.get(a) ?? 0) + 1);
      else spousesOf.set(a, [...(spousesOf.get(a) ?? []), b]);
    }
  }
  const events = new Map([...g.nodes.values()].filter((n): n is Event => n.type === "event").map((e) => [e.id, e]));
  const ref = (id: string): Ref => {
    const p = people.get(id);
    return { id, name: p?.name ?? id, href: `/p/${idToSlug(id)}`, note: p ? yearSpan(p.born, p.died) : undefined };
  };

  const sized = new Map<string, { w: number; h: number }>();
  // A ruler and their spouse cards form one block: spouses in two columns
  // to the right, the ruler's card at the block's top-left.
  const spouseGrid = (id: string) => {
    const all = spousesOf.get(id)?.length ?? 0;
    const shown = Math.min(spouseCap, all);
    const cols = shown;
    const rows = shown > 0 ? 1 : 0;
    return { shown, cols, rows, more: all > shown };
  };
  const blockW = new Map<string, number>();
  const blockH = new Map<string, number>();
  // In the famous-only tree a card that counts hidden children or spouses
  // carries one more row of chips, so it is drawn taller.
  const extraRow = (id: string) => (only && ((down.get(id) ?? []).some((c) => houseKeep.has(c) && !keep.has(c)) || hiddenSpouses.has(id)) ? CARD.moreRow : 0);
  for (const id of keep) {
    const size = rulers.has(id) ? { w: CARD.emperorW, h: CARD.emperorH + extraRow(id) } : { w: CARD.w, h: CARD.h + extraRow(id) };
    sized.set(id, size);
    const sg = spouseGrid(id);
    blockW.set(id, size.w + (sg.cols > 0 ? sg.cols * (CARD.spouseW + CARD.gap) + (sg.more ? CARD.gap + 56 : 0) : 0));
    blockH.set(id, Math.max(size.h, sg.rows * (CARD.spouseH + CARD.gap) - CARD.gap));
  }
  const edges: TreeEdge[] = [];
  for (const e of g.edges) {
    if (e.type !== "child_of" || !keep.has(e.from) || !keep.has(e.to)) continue;
    edges.push({ id: `${e.to}>${e.from}`, source: e.to, target: e.from, kind: "child", ...(e.kind === "tradition" ? { tradition: true } : e.kind === "adopted" ? { adopted: true } : {}) });
  }
  if (scope === "house") for (const [a, b] of successions) if (keep.has(a) && keep.has(b)) edges.push({ id: `${a}>>${b}`, source: a, target: b, kind: "next" });
  // Two tree members married to each other (both with their own lines) are
  // joined by a marriage line, from the ruler or the man to the other.
  for (const e of g.edges) {
    if (e.type !== "spouse_of" || !keep.has(e.from) || !keep.has(e.to)) continue;
    const toFrom = (rulers.has(e.to) && !rulers.has(e.from)) || (!rulers.has(e.from) && people.get(e.from)?.gender === "f" && people.get(e.to)?.gender === "m");
    const [h, w] = toFrom ? [e.to, e.from] : [e.from, e.to];
    if (!edges.some((x) => x.kind === "marriage" && ((x.source === h && x.target === w) || (x.source === w && x.target === h)))) edges.push({ id: `${h}~${w}`, source: h, target: w, kind: "marriage", via: h });
  }
  const born = (id: string) => Number(year(people.get(id)?.born)) || 9999;
  // A child with two parents in the tree hangs under the ruler, or else the father.
  const homeParent = (c: string) =>
    [...(up.get(c) ?? []), ...successions.filter(([, s]) => s === c).map(([p]) => p)]
      .filter((p) => keep.has(p))
      .sort((a, b) => Number(rulers.has(b)) - Number(rulers.has(a)) || Number(people.get(b)?.gender === "m") - Number(people.get(a)?.gender === "m"))[0];
  const hasKids = (id: string) => (down.get(id) ?? []).some((c) => keep.has(c));

  // Layout units: a person with children, or a throne, is a unit of their
  // own; childless siblings share stacks of up to STACK cards.
  const unitOf = new Map<string, string>();
  const stacks = new Map<string, string[]>();
  for (const id of keep) if (hasKids(id) || rulers.has(id) || !homeParent(id)) unitOf.set(id, id);
  for (const pid of keep) {
    const loose = (down.get(pid) ?? []).filter((c) => keep.has(c) && !unitOf.has(c) && homeParent(c) === pid).sort((a, b) => born(a) - born(b));
    if (loose.length < STACK_FROM) {
      for (const c of loose) unitOf.set(c, c);
      continue;
    }
    for (let i = 0; i < loose.length; i += STACK) {
      const sid = `stack:${pid}:${i / STACK}`;
      const members = loose.slice(i, i + STACK);
      stacks.set(sid, members);
      for (const m of members) unitOf.set(m, sid);
    }
  }
  const gr = new dagre.graphlib.Graph();
  gr.setGraph({ rankdir: "TB", nodesep: 18, ranksep: 200, marginx: 24, marginy: 24 });
  gr.setDefaultEdgeLabel(() => ({}));
  for (const id of keep) if (unitOf.get(id) === id) gr.setNode(id, { width: blockW.get(id)!, height: blockH.get(id)! });
  for (const [sid, members] of stacks) {
    gr.setNode(sid, { width: Math.max(...members.map((m) => sized.get(m)!.w)), height: members.reduce((h, m) => h + sized.get(m)!.h, 0) + (members.length - 1) * CARD.gap });
  }
  for (const e of edges) {
    if (e.kind === "marriage") continue;
    const unit = unitOf.get(e.target)!;
    if (unit === e.target) gr.setEdge(e.source, e.target);
    else if (homeParent(e.target) === e.source && stacks.get(unit)![0] === e.target) gr.setEdge(e.source, unit);
  }
  dagre.layout(gr);

  // Where each person's card starts: top-left corner.
  const place = new Map<string, { left: number; top: number }>();
  for (const id of keep) {
    const unit = unitOf.get(id)!;
    const pos = gr.node(unit);
    if (unit === id) place.set(id, { left: pos.x - pos.width / 2, top: pos.y - pos.height / 2 });
    else {
      const members = stacks.get(unit)!;
      const above = members.slice(0, members.indexOf(id));
      place.set(id, { left: pos.x - sized.get(id)!.w / 2, top: pos.y - pos.height / 2 + above.reduce((h, m) => h + sized.get(m)!.h + CARD.gap, 0) });
    }
  }
  // Lines into a stack: the parent reaches the top card; each card below
  // hangs off the one above. A second parent's line to a stacked card is a link.
  for (const e of edges) {
    if (e.kind === "marriage") continue;
    const unit = unitOf.get(e.target)!;
    if (unit === e.target) continue;
    const members = stacks.get(unit)!;
    const k = members.indexOf(e.target);
    if (homeParent(e.target) !== e.source) e.route = "link";
    else if (k > 0) {
      e.route = "stack";
      e.via = e.source;
      e.source = members[k - 1];
    }
  }

  const nodes: TreeNode[] = [];
  for (const id of keep) {
    const p = people.get(id);
    if (!p) continue;
    const size = sized.get(id)!;
    const { left, top } = place.get(id)!;
    const reigns = reignsOf(g, id);
    const role: Role = rulers.has(id) ? "emperor" : p.gender === "f" ? "princess" : p.gender === "m" ? "prince" : "person";
    const battles: BattleRef[] = g.edges
      .filter((e) => e.type === "fought_in" && e.from === id)
      .map((edge) => ({ edge, e: events.get(edge.to) }))
      .filter((x): x is { edge: (typeof g.edges)[number]; e: Event } => !!x.e)
      .sort((a, b) => compareHDates(a.e.date, b.e.date))
      .map(({ edge, e }) => {
        // The other sides of the fight, by their polity, or else by the people on them.
        const others = g.edges.filter((o) => o.type === "fought_in" && o.to === e.id && o.from !== id && o.side !== edge.side);
        const sides = [...new Set(others.map((o) => (o.side ? nameOf(g, o.side) : nameOf(g, o.from))))];
        return {
          id: e.id,
          name: e.name,
          href: `/e/${idToSlug(e.id)}`,
          note: formatHDate(e.date),
          when: e.end ? `${formatHDate(e.date)} – ${formatHDate(e.end)}` : formatHDate(e.date),
          against: sides.join(", "),
          outcome: e.outcome,
          big: e.significance === 3 || undefined,
        };
      });
    const spouses = g.edges
      .filter((e) => e.type === "spouse_of" && (e.from === id || e.to === id))
      .map((e) => ref(e.from === id ? e.to : e.from));
    nodes.push({
      id,
      name: p.name,
      role,
      lived: yearSpan(p.born, p.died),
      portrait: portraitOf(id)?.file,
      born: p.born && formatHDate(p.born),
      died: p.died && formatHDate(p.died),
      reigns: reigns.length ? reigns.map((r) => ({ from: formatHDate(r.start), to: formatHDate(r.end) })) : undefined,
      year: reigns.length ? Math.min(...reigns.map((r) => parseHDate(r.start)?.year ?? 9999)) : (p.born ? (parseHDate(p.born)?.year ?? undefined) : undefined),
      span: lifeSpan(p.born, p.died, reigns),
      ruled: reigns.length ? `Ruled ${reigns.map((r) => yearSpan(r.start, r.end)).join(", ")}` : undefined,
      x: left,
      y: top,
      w: size.w,
      h: size.h,
      href: `/p/${idToSlug(id)}`,
      parents: (up.get(id) ?? []).map(ref),
      spouses,
      spousesShown: Math.min(spouseCap, spousesOf.get(id)?.length ?? 0),
      children: (down.get(id) ?? []).map(ref),
      battles,
      hook: p.hook,
      epithet: p.epithet,
      otherNames: p.otherNames,
      order: order.get(id),
      rankWord: rankWordOf(id),
      connector: only && !only.has(id) ? true : undefined,
      hiddenKids: only ? (down.get(id) ?? []).filter((c) => houseKeep.has(c) && !keep.has(c)).length || undefined : undefined,
      hiddenSpouses: only ? hiddenSpouses.get(id) : undefined,
      gk: p.gk,
      gender: p.gender === "m" || p.gender === "f" ? p.gender : undefined,
      notes: p.notes,
    });
    // Spouse cards to the right of the ruler, in the same row.
    (spousesOf.get(id) ?? []).slice(0, spouseCap).forEach((sid, i) => {
      const sp = people.get(sid)!;
      nodes.push({
        id: sid,
        name: sp.name,
        // A ruler's spouse is an empress; a prince's wife is a princess of the house.
        role: rulers.has(id) ? "consort" : sp.gender === "f" ? "princess" : sp.gender === "m" ? "prince" : "person",
        lived: yearSpan(sp.born, sp.died),
        portrait: portraitOf(sid)?.file,
        born: sp.born && formatHDate(sp.born),
        died: sp.died && formatHDate(sp.died),
        span: lifeSpan(sp.born, sp.died),
        x: left + size.w + CARD.gap + i * (CARD.spouseW + CARD.gap),
        y: top + (size.h - CARD.spouseH) / 2,
        w: CARD.spouseW,
        h: CARD.spouseH,
        href: `/p/${idToSlug(sid)}`,
        parents: (up.get(sid) ?? []).map(ref),
        spouses: [ref(id)],
        spousesShown: 0,
        children: (down.get(sid) ?? []).filter((c) => keep.has(c)).map(ref),
        battles: [],
        hook: sp.hook,
        epithet: sp.epithet,
        otherNames: sp.otherNames,
        spouseOf: id,
        rankWord,
        roleWord: rulers.has(id) ? consortWord(rankWord, sp.gender) : undefined,
        notes: sp.notes,
      });
      // Spouses chain card to card, so the line never runs under a card.
      const prev = i === 0 ? id : (spousesOf.get(id) ?? [])[i - 1];
      edges.push({ id: `${id}~${sid}`, source: prev, target: sid, kind: "marriage", via: id });
    });
  }
  // Stagger the family lines: within each row of children, parents are
  // numbered left to right and their horizontal runs sit at different
  // heights. Stack and link lines take no part in this.
  const pos = new Map(nodes.map((n) => [n.id, n]));
  const fanned = (e: TreeEdge) => e.kind === "child" && !e.route;
  for (const e of edges) if (e.kind === "next") e.route = "link";
  const byRow = new Map<number, Set<string>>();
  for (const e of edges) {
    if (!fanned(e)) continue;
    const rowY = pos.get(e.target)?.y ?? 0;
    byRow.set(rowY, (byRow.get(rowY) ?? new Set()).add(e.source));
  }
  const laneOf = new Map<string, number>();
  for (const [rowY, parents] of byRow) {
    const sorted = [...parents].sort((a, b) => (pos.get(a)?.x ?? 0) - (pos.get(b)?.x ?? 0));
    sorted.forEach((pid, i) => laneOf.set(`${rowY}|${pid}`, i % 4));
  }
  for (const e of edges) if (fanned(e)) e.lane = laneOf.get(`${pos.get(e.target)?.y ?? 0}|${e.source}`) ?? 0;
  // One line per child, fanned out from the parent card.
  const kids = new Map<string, TreeEdge[]>();
  for (const e of edges) if (fanned(e)) kids.set(e.source, [...(kids.get(e.source) ?? []), e]);
  for (const [pid, es] of kids) {
    const parent = pos.get(pid)!;
    const cx = (id: string) => { const n = pos.get(id)!; return n.x + n.w / 2; };
    const byX = [...es].sort((a, b) => cx(a.target) - cx(b.target));
    const byDist = [...es].sort((a, b) => Math.abs(cx(b.target) - cx(pid)) - Math.abs(cx(a.target) - cx(pid)));
    byX.forEach((e, i) => { e.fan = { i, n: es.length, rank: byDist.indexOf(e), w: parent.w }; });
  }

  return { nodes, edges, root: rootId };
}

// buildBattles lists every battle and siege with its sides, in date order,
// for the wars page and the war pages. Built once for the whole graph.
// A fighter is drawn as a ruler if they held a throne, as a prince or
// princess if a parent of theirs did, else as a plain person.
export function buildBattles(g: Graph): BattleView[] {
  const people = new Map([...g.nodes.values()].filter((n): n is Person => n.type === "person").map((p) => [p.id, p]));
  const reignsAll = [...g.nodes.values()].filter((n) => n.type === "reign").sort((a, b) => compareHDates(a.start, b.start));
  const rulers = new Set(reignsAll.map((r) => r.person));
  const royalChild = new Set(g.edges.filter((e) => e.type === "child_of" && rulers.has(e.to)).map((e) => e.from));
  const roleOf = (p: Person): Role => (rulers.has(p.id) ? "emperor" : !royalChild.has(p.id) ? "person" : p.gender === "f" ? "princess" : p.gender === "m" ? "prince" : "person");
  return [...g.nodes.values()]
    .filter((n): n is Event => n.type === "event" && (n.kind === "battle" || n.kind === "siege"))
    .sort((a, b) => compareHDates(a.date, b.date))
    .map((e) => {
      const sides = new Map<string, Fighter[]>();
      for (const edge of g.edges) {
        if (edge.type !== "fought_in" || edge.to !== e.id) continue;
        const p = people.get(edge.from);
        if (!p) continue;
        const label = edge.side ? nameOf(g, edge.side) : "Took part";
        const throneOf = reignsAll.find((r) => r.person === p.id);
        const polity = throneOf ? g.nodes.get(throneOf.polity) : undefined;
        const word = polity?.type === "polity" ? polity.rulerWord || (/empire/i.test(polity.name) ? "Emperor" : "King") : undefined;
        sides.set(label, [...(sides.get(label) ?? []), { id: p.id, name: p.name, href: `/p/${idToSlug(p.id)}`, note: yearSpan(p.born, p.died), role: roleOf(p), lived: yearSpan(p.born, p.died), portrait: portraitOf(p.id)?.file, rankWord: word }]);
      }
      const place = e.place ? g.nodes.get(e.place) : undefined;
      return {
        id: e.id,
        name: e.name,
        kind: e.kind,
        date: formatHDate(e.date),
        place: place && "name" in place ? place.name : undefined,
        outcome: e.outcome,
        summary: e.summary,
        sides: [...sides.entries()].map(([label, people]) => ({ label, people })),
        href: `/e/${idToSlug(e.id)}`,
      };
    });
}
