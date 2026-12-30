// The world is every chapter laid out on one canvas along one year axis
// that runs down the page: each chapter is a tall box, its cards sitting
// at their years, and chapters that overlap in time stand side by side,
// so whoever ruled at the same time sits level. A box holds family trees
// (and columns of rulers whose kin are unknown) or columns of event
// cards. Built once at build time from the graph.
import { formatHDate, parseHDate } from "../graph/dates";
import { idToSlug } from "../graph/queries";
import type { Chapter, Event, Graph } from "../graph/types";
import { portraitOf } from "../portraits";
import { buildBattles, buildTree, CARD, yearSpan, type BattleView, type Tree, type TreeEdge, type TreeNode } from "./tree";
import { famousSet } from "./famous";
import { signals } from "../importance";
import { ageBands, makeAxis, type AgeBand, type Gap, type Tick } from "./timeline";

const EVENT_CARD = { w: 260, h: 116, gap: 36 };
const PAD = 108; // inside a chapter box: room on the left for the year labels ("1000 BCE") beside the first column
const HEAD = 150; // room for the chapter title inside the box
const TREE_GAP = 140; // between two trees in one chapter
const COL_GAP = 160; // between two chapter boxes standing side by side
const GENERATION = 25; // years a child sits below a parent when no date is known
const LABEL_W = 220; // the lane or list title at the row's left

export type EventCard = {
  id: string;
  name: string;
  kind: Event["kind"];
  when: string;
  year: number; // where it sits in time, for the "this year" view
  summary: string;
  outcome?: string;
  href: string;
  image?: string;
  x: number;
  y: number;
  w: number;
  h: number;
};
export type LabelView = { id: string; text: string; note?: string; x: number; y: number };
export type ListView = { title: string; note?: string; members: TreeNode[] };
export type LaneView = { title: string; items: EventCard[] };
export type ChapterView = {
  id: string;
  title: string;
  hook: string;
  years: string;
  span: [number, number]; // first and last year as numbers, BCE negative
  order: number;
  shape: Chapter["shape"];
  x: number;
  y: number;
  w: number;
  h: number;
  trees: Tree[];
  lists: ListView[];
  lanes: LaneView[];
  labels: LabelView[];
  portraits: string[]; // a few faces for the zoomed-out cover
};
export type World = {
  chapters: ChapterView[];
  people: TreeNode[];
  events: EventCard[];
  edges: TreeEdge[];
  battles: BattleView[];
  chapterOf: Record<string, string>;
  ticks: Tick[]; // the year rules across the canvas
  ages: AgeBand[]; // the era bands on the pinned year rail
  w: number; // the canvas width, for the rules
  h: number;
};

function bounds(nodes: { x: number; y: number; w: number; h: number }[]) {
  const xs = nodes.map((n) => n.x);
  const ys = nodes.map((n) => n.y);
  const right = nodes.map((n) => n.x + n.w);
  const bottom = nodes.map((n) => n.y + n.h);
  return nodes.length ? { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...right) - Math.min(...xs), h: Math.max(...bottom) - Math.min(...ys) } : { x: 0, y: 0, w: 0, h: 0 };
}

// only, when given, is the famous-only world: trees pruned to the famous
// and those who join them, rows of only the famous, lanes of only the top
// events, and no box for a chapter left with nothing to show.
export function buildWorld(g: Graph, only?: Set<string>): World {
  const chapters = [...g.nodes.values()].filter((n): n is Chapter => n.type === "chapter").sort((a, b) => a.order - b.order);
  const events = new Map([...g.nodes.values()].filter((n): n is Event => n.type === "event").map((e) => [e.id, e]));
  const yearOf = (d?: { value: string; precision: string }) => (d ? (parseHDate(d as Event["date"])?.year ?? undefined) : undefined);
  // Every tree is built first, so a person who sits in some chapter's tree
  // is never drawn again as a row member elsewhere.
  const treesOf = new Map(chapters.map((ch) => [ch.id, (ch.roots ?? []).map((root) => buildTree(g, root, "house", only)).filter((t) => t.nodes.length)]));
  const inAnyTree = new Set([...treesOf.values()].flat().flatMap((t) => t.nodes.map((n) => n.id)));

  // Pass one: lay each chapter out across the page (x) and give every card
  // a year (its anchor). Heights come later, once the axis knows where
  // cards would collide.
  type Column<T> = { x: number; w: number; items: T[] };
  type Draft = {
    ch: Chapter;
    from: number;
    to: number;
    trees: Tree[];
    anchor: Map<string, number>;
    stackUnder: Map<string, string>; // card -> the card it hangs under in a stack
    lists: { def: NonNullable<Chapter["lists"]>[number]; col: Column<TreeNode> }[];
    lanes: { def: NonNullable<Chapter["lanes"]>[number]; col: Column<EventCard> }[];
    width: number;
  };
  const drafts: Draft[] = [];
  const gaps: Gap[] = [];
  for (const ch of chapters) {
    const from = yearOf(ch.from) ?? 0;
    const to = yearOf(ch.to) ?? from;
    const anchor = new Map<string, number>();
    const stackUnder = new Map<string, string>();
    const trees: Tree[] = [];
    let x = PAD;
    for (const t of treesOf.get(ch.id) ?? []) {
      const b = bounds(t.nodes);
      for (const n of t.nodes) n.x += x - b.x;
      x += b.w + TREE_GAP;
      trees.push(t);
      const byId = new Map(t.nodes.map((n) => [n.id, n]));
      const parentsOf = new Map<string, string[]>();
      const kidsOf = new Map<string, string[]>();
      for (const e of t.edges) {
        if (e.kind === "marriage") continue;
        if (e.route === "stack") {
          stackUnder.set(e.target, e.source);
          if (e.via) {
            parentsOf.set(e.target, [...(parentsOf.get(e.target) ?? []), e.via]);
            kidsOf.set(e.via, [...(kidsOf.get(e.via) ?? []), e.target]);
          }
          continue;
        }
        parentsOf.set(e.target, [...(parentsOf.get(e.target) ?? []), e.source]);
        kidsOf.set(e.source, [...(kidsOf.get(e.source) ?? []), e.target]);
      }
      // Rulers sit at their accession; a consort beside her ruler; anyone
      // else at their birth year, or a generation below their parent, or
      // a generation above their first child; a lone undated card at the
      // chapter's start.
      for (const n of t.nodes) if (n.role === "emperor" && n.year !== undefined) anchor.set(n.id, n.year);
      for (let pass = 0; pass < 6; pass++) {
        for (const n of t.nodes) {
          if (anchor.has(n.id)) continue;
          if (n.spouseOf && anchor.has(n.spouseOf)) anchor.set(n.id, anchor.get(n.spouseOf)!);
          else if (n.year !== undefined && n.role !== "emperor") anchor.set(n.id, n.year);
          else {
            const ps = (parentsOf.get(n.id) ?? []).filter((p) => anchor.has(p));
            const ks = (kidsOf.get(n.id) ?? []).filter((k) => anchor.has(k));
            if (ps.length) anchor.set(n.id, Math.max(...ps.map((p) => anchor.get(p)!)) + GENERATION);
            else if (ks.length) anchor.set(n.id, Math.min(...ks.map((k) => anchor.get(k)!)) - GENERATION);
          }
        }
      }
      for (const n of t.nodes) if (!anchor.has(n.id)) anchor.set(n.id, from);
      // A husband and wife who both have their own line sit level, at the
      // ruler's (or the man's) year, unless she ruled in her own right.
      for (const e of t.edges) {
        const w = byId.get(e.target);
        if (e.kind === "marriage" && w && !w.spouseOf && w.role !== "emperor" && anchor.has(e.source)) anchor.set(e.target, anchor.get(e.source)!);
      }
      // A child never sits above a parent, a next ruler never above the last.
      for (let pass = 0; pass < 8; pass++) {
        for (const e of t.edges) {
          if (e.kind === "marriage" || e.route === "stack") continue;
          const a = anchor.get(e.source)!;
          const b = anchor.get(e.target)!;
          if (b < a + 1) anchor.set(e.target, a + 1);
        }
      }
      for (const n of t.nodes) if (n.spouseOf) anchor.set(n.id, anchor.get(n.spouseOf)!);
      for (const [c, above] of stackUnder) anchor.set(c, anchor.get(above)!);
      // Where two cards of this tree share a column of the page, the axis
      // must leave room for the upper one (and the stack hanging under it).
      const stackH = (id: string) => {
        let h = byId.get(id)!.h;
        for (const [c, above] of stackUnder) if (above === id) h += CARD.gap + stackH(c);
        return h;
      };
      const tops = t.nodes.filter((n) => !stackUnder.has(n.id));
      for (const a of tops)
        for (const b of tops) {
          if (a === b || !(a.x < b.x + b.w && b.x < a.x + a.w)) continue;
          const ya = anchor.get(a.id)!;
          let yb = anchor.get(b.id)!;
          if (ya > yb || (ya === yb && a.id > b.id)) continue;
          if (ya === yb) {
            yb = ya + 1;
            anchor.set(b.id, yb);
          }
          gaps.push({ from: ya, to: yb, px: stackH(a.id) + 60 });
        }
    }
    // Rows of people become narrow columns beside the trees, each card at its year.
    const lists: Draft["lists"] = [];
    for (const list of ch.lists ?? []) {
      const col: Column<TreeNode> = { x, w: 0, items: [] };
      for (const id of list.members) {
        if (inAnyTree.has(id) || (only && !only.has(id))) continue;
        const node = buildTree(g, id, "ego").nodes.find((n) => n.id === id);
        if (!node) continue;
        node.spousesShown = 0;
        if (list.word && node.role !== "emperor") {
          node.role = "person";
          node.roleWord = list.word;
        }
        node.x = x;
        col.items.push(node);
        col.w = Math.max(col.w, node.w);
        if (node.year !== undefined) anchor.set(node.id, node.year);
      }
      if (!col.items.length) continue;
      // Undated members spread over the chapter's years in the order given.
      const undated = col.items.filter((n) => !anchor.has(n.id));
      undated.forEach((n, i) => anchor.set(n.id, from + ((to - from) * (i + 1)) / (undated.length + 1)));
      col.items.sort((a, b) => anchor.get(a.id)! - anchor.get(b.id)!);
      lists.push({ def: list, col });
      x += Math.max(col.w, LABEL_W) + CARD.gap * 3;
    }
    const lanes: Draft["lanes"] = [];
    for (const lane of ch.lanes ?? []) {
      const col: Column<EventCard> = { x, w: EVENT_CARD.w, items: [] };
      for (const e of lane.items.map((id) => events.get(id)).filter((e): e is Event => !!e && (!only || e.significance === 3))) {
        col.items.push({
          id: e.id,
          name: e.name,
          kind: e.kind,
          when: e.end ? `${formatHDate(e.date)} – ${formatHDate(e.end)}` : formatHDate(e.date),
          year: yearOf(e.date) ?? from,
          summary: e.summary,
          outcome: e.outcome,
          href: `/e/${idToSlug(e.id)}`,
          image: portraitOf(e.id)?.file,
          x,
          y: 0,
          w: EVENT_CARD.w,
          h: EVENT_CARD.h,
        });
        // An event after the chapter's own time (a city dug up in 1921)
        // stacks under the chapter's last year instead of stretching the
        // box down the centuries; its card still shows its real date.
        anchor.set(e.id, Math.min(yearOf(e.date) ?? from, to));
      }
      col.items.sort((a, b) => anchor.get(a.id)! - anchor.get(b.id)!);
      lanes.push({ def: lane, col });
      x += EVENT_CARD.w + CARD.gap * 3;
    }
    if (only && !trees.length && !lists.length && !lanes.length) continue;
    drafts.push({ ch, from, to, trees, anchor, stackUnder, lists, lanes, width: Math.max(x - CARD.gap * 3 + PAD, 1200) });
  }

  // The axis: years to pixels, stretched where cards need the room.
  const axis = makeAxis(gaps);

  // Pass two: heights from the axis, then boxes packed side by side.
  const out: ChapterView[] = [];
  const people: TreeNode[] = [];
  const cards: EventCard[] = [];
  const edges: TreeEdge[] = [];
  const chapterOf: Record<string, string> = {};
  const placed: { x: number; y: number; w: number; h: number }[] = [];
  for (const d of drafts) {
    const { ch, anchor } = d;
    let top = axis.y(d.from) - HEAD;
    let bottom = axis.y(d.to);
    const labels: LabelView[] = [];
    for (const t of d.trees) {
      for (const n of t.nodes) if (!d.stackUnder.has(n.id)) n.y = axis.y(anchor.get(n.id)!);
      const byId = new Map(t.nodes.map((n) => [n.id, n]));
      // The axis only stretches so far; a card still landing on another in
      // its column, or above a parent, is nudged down. Cards are taken in
      // year order, parents before children, so the nudges only ever push down.
      const stackH = (id: string): number => {
        let h = byId.get(id)!.h;
        for (const [c, above] of d.stackUnder) if (above === id && byId.has(c)) h += CARD.gap + stackH(c);
        return h;
      };
      const parentsOf = new Map<string, string[]>();
      for (const e of t.edges) if (e.kind !== "marriage" && e.route !== "stack") parentsOf.set(e.target, [...(parentsOf.get(e.target) ?? []), e.source]);
      const tops = t.nodes.filter((n) => !d.stackUnder.has(n.id)).sort((a, b) => anchor.get(a.id)! - anchor.get(b.id)! || a.x - b.x);
      const done: TreeNode[] = [];
      for (const n of tops) {
        let y = n.y;
        for (const pid of parentsOf.get(n.id) ?? []) {
          const p = byId.get(pid);
          if (p && !d.stackUnder.has(pid)) y = Math.max(y, p.y + p.h + 72);
        }
        for (const m of done) if (n.x < m.x + m.w && m.x < n.x + n.w) y = Math.max(y, m.y + stackH(m.id) + 90);
        n.y = y;
        if (n.spouseOf && byId.has(n.spouseOf)) n.y = byId.get(n.spouseOf)!.y;
        done.push(n);
      }
      // Stacked cards hang under the card above, top to bottom.
      const order = [...d.stackUnder.keys()].filter((c) => byId.has(c));
      for (let pass = 0; pass < 6; pass++) for (const c of order) {
        const above = byId.get(d.stackUnder.get(c)!)!;
        byId.get(c)!.y = above.y + above.h + CARD.gap;
      }
      for (const n of t.nodes) {
        bottom = Math.max(bottom, n.y + n.h);
        // An undated founder sits a generation above the first dated ruler,
        // which can be above the chapter's first year: the box grows to hold him.
        top = Math.min(top, n.y - HEAD);
      }
    }
    // Columns: each card at its year, pushed down only as far as the card above it.
    const settle = (items: { id: string; y: number; h: number }[], gap: number) => {
      let floor = axis.y(d.from) + 90;
      for (const it of items) {
        it.y = Math.max(axis.y(anchor.get(it.id)!), floor);
        floor = it.y + it.h + gap;
        bottom = Math.max(bottom, it.y + it.h);
      }
    };
    const lists: ListView[] = [];
    for (const [li, l] of d.lists.entries()) {
      settle(l.col.items, CARD.gap);
      labels.push({ id: `${ch.id}:list${li}`, text: l.def.title, note: l.def.note, x: l.col.x, y: axis.y(d.from) - 10 });
      lists.push({ title: l.def.title, note: l.def.note, members: l.col.items });
    }
    const lanes: LaneView[] = [];
    for (const [li, l] of d.lanes.entries()) {
      settle(l.col.items, EVENT_CARD.gap / 2);
      labels.push({ id: `${ch.id}:lane${li}`, text: l.def.title, x: l.col.x, y: axis.y(d.from) - 10 });
      lanes.push({ title: l.def.title, items: l.col.items });
    }
    const w = d.width;
    const h = bottom + PAD - top;
    // Stand the box beside any box it overlaps in time.
    let x0 = 0;
    for (let guard = 0; guard < 50; guard++) {
      const hit = placed.find((p) => x0 < p.x + p.w + COL_GAP && p.x < x0 + w + COL_GAP && top < p.y + p.h && p.y < top + h);
      if (!hit) break;
      x0 = hit.x + hit.w + COL_GAP;
    }
    placed.push({ x: x0, y: top, w, h });
    for (const t of d.trees) {
      for (const n of t.nodes) {
        n.x += x0;
        chapterOf[n.id] = ch.id;
      }
      people.push(...t.nodes);
      edges.push(...t.edges);
    }
    for (const l of lists)
      for (const n of l.members) {
        n.x += x0;
        chapterOf[n.id] = ch.id;
        people.push(n);
      }
    for (const l of lanes)
      for (const c of l.items) {
        c.x += x0;
        chapterOf[c.id] = ch.id;
        cards.push(c);
      }
    for (const lb of labels) lb.x += x0;
    const faces = [
      ...d.trees.flatMap((t) => t.nodes.filter((n) => n.portrait && n.role === "emperor").sort((a, b) => (a.order ?? 99) - (b.order ?? 99))).map((n) => n.portrait!),
      ...lists.flatMap((l) => l.members.filter((n) => n.portrait).map((n) => n.portrait!)),
      ...lanes.flatMap((l) => l.items.filter((c) => c.image).map((c) => c.image!)),
    ];
    out.push({
      id: ch.id,
      title: ch.title,
      hook: ch.hook,
      years: yearSpan(ch.from, ch.to),
      span: [d.from, d.to],
      order: ch.order,
      shape: ch.shape,
      x: x0,
      y: top,
      w,
      h,
      trees: d.trees,
      lists,
      lanes,
      labels,
      portraits: [...new Set(faces)].slice(0, 4),
    });
  }
  const battles: BattleView[] = buildBattles(g);
  const first = Math.min(...drafts.map((d) => d.from));
  const last = Math.max(...drafts.map((d) => d.to));
  const wAll = Math.max(...placed.map((p) => p.x + p.w));
  const hAll = Math.max(...placed.map((p) => p.y + p.h));
  return { chapters: out, people, events: cards, edges, battles, chapterOf, ticks: axis.ticks(first, last), ages: ageBands(axis, first, last), w: wAll, h: hAll };
}

// chapterFor finds the chapter a person or event sits in, by id.
export const chapterFor = <C extends { id: string }>(world: { chapters: C[]; chapterOf: Record<string, string> }, id: string) => world.chapters.find((c) => c.id === world.chapterOf[id]);
// What a row calls a person who was never royal (General, Leader), if they sit in one.
export const rowWord = (world: World, id: string) => world.chapters.flatMap((c) => c.lists).find((l) => l.members.some((m) => m.id === id))?.members.find((m) => m.id === id)?.roleWord;

// The canvas gets a lighter world: a chapter's trees as card ids, not a
// second copy of every card (the cards are in `people`, the lines in
// `edges`), and no battles: wars have their own page.
export type CanvasChapter = Omit<ChapterView, "trees" | "lists" | "lanes"> & { trees: { root: string; nodes: string[] }[] };
export type CanvasWorld = Omit<World, "chapters" | "battles"> & { chapters: CanvasChapter[] };
export function toCanvas(world: World): CanvasWorld {
  return {
    people: world.people,
    events: world.events,
    edges: world.edges,
    chapterOf: world.chapterOf,
    ticks: world.ticks,
    ages: world.ages,
    w: world.w,
    h: world.h,
    chapters: world.chapters.map((c) => ({
      id: c.id,
      title: c.title,
      hook: c.hook,
      years: c.years,
      span: c.span,
      order: c.order,
      shape: c.shape,
      x: c.x,
      y: c.y,
      w: c.w,
      h: c.h,
      labels: c.labels,
      portraits: c.portraits,
      trees: c.trees.map((t) => ({ root: t.root, nodes: t.nodes.map((n) => n.id) })),
    })),
  };
}

// The famous-only world ships as a diff on the full one: the same cards,
// so only each card's place and its famous-only extras travel, plus the
// pruned lines and the smaller boxes. The canvas puts the two together.
export type FamousCanvas = Omit<CanvasWorld, "people" | "events"> & {
  people: { id: string; x: number; y: number; h: number; connector?: boolean; hiddenKids?: number; hiddenSpouses?: number }[];
  events: { id: string; x: number; y: number }[];
};
export function toFamousCanvas(world: World): FamousCanvas {
  const c = toCanvas(world);
  return {
    ...c,
    people: world.people.map((n) => ({ id: n.id, x: n.x, y: n.y, h: n.h, ...(n.connector ? { connector: true } : {}), ...(n.hiddenKids ? { hiddenKids: n.hiddenKids } : {}), ...(n.hiddenSpouses ? { hiddenSpouses: n.hiddenSpouses } : {}) })),
    events: world.events.map((e) => ({ id: e.id, x: e.x, y: e.y })),
  };
}
export function fromFamousCanvas(all: CanvasWorld, lite: FamousCanvas): CanvasWorld {
  const people = new Map(all.people.map((n) => [n.id, n]));
  const events = new Map(all.events.map((e) => [e.id, e]));
  return {
    ...lite,
    people: lite.people.flatMap((p) => {
      const n = people.get(p.id);
      return n ? [{ ...n, x: p.x, y: p.y, h: p.h, connector: p.connector, hiddenKids: p.hiddenKids, hiddenSpouses: p.hiddenSpouses }] : [];
    }),
    events: lite.events.flatMap((e) => {
      const c = events.get(e.id);
      return c ? [{ ...c, x: e.x, y: e.y }] : [];
    }),
  };
}

// The world is the same for every page of a build, so it is built once per
// process: 1,100 pages used to rebuild it 1,100 times.
const worlds = new WeakMap<Graph, World>();
export function worldOf(g: Graph): World {
  let w = worlds.get(g);
  if (!w) {
    w = buildWorld(g);
    worlds.set(g, w);
  }
  return w;
}
// The famous-only world, from the pulled fame signals and the hand overrides.
const famousWorlds = new WeakMap<Graph, World>();
const famousSets = new WeakMap<Graph, Set<string>>();
export function famousOf(g: Graph): Set<string> {
  let s = famousSets.get(g);
  if (!s) {
    s = famousSet(g, signals);
    famousSets.set(g, s);
  }
  return s;
}
export function famousWorldOf(g: Graph): World {
  let w = famousWorlds.get(g);
  if (!w) {
    w = buildWorld(g, famousOf(g));
    famousWorlds.set(g, w);
  }
  return w;
}
