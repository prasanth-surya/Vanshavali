"use client";

import "@xyflow/react/dist/style.css";
import {
  Background,
  BackgroundVariant,
  Controls,
  Panel as FlowPanel,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Edge,
  type Node,
  type NodeMouseHandler,
  type OnNodesChange,
  type Viewport,
} from "@xyflow/react";
import { Crown, Eye, EyeOff, Footprints, History, ListTree, MapPin, Menu, Swords, X } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type Tree, type TreeNode } from "@/lib/tree/tree";
import { chapterFor, type EventCard as EventCardData, type CanvasWorld } from "@/lib/tree/world";
import type { FindItem } from "@/lib/search";
import { idToSlug } from "@/lib/graph/queries";
import { useAllWorld } from "./use-all-world";
import { ChapterBox, EventCard, RowLabel, YearRule, type ChapterBoxNode, type EventCardNode, type RowLabelNode, type YearRuleNode } from "./chapter-nodes";
import { edgeTypes, MARKER, TreeMarkers } from "./edges";
import { Find } from "./find";
import { relatedTo } from "./highlight";
import { PersonCard, type Detail, type PersonCardNode } from "./nodes";
import { EventPanel, HoverCard } from "./panels";
import { Panel } from "./panel";
import { QuietContext, ShowAllContext, TourContext } from "./quiet";
import { buildTour, chapterSlug, nextChapter } from "@/lib/tree/tour";
import { TourBar } from "./tour-bar";
import { Tip } from "@/components/tooltip";
import { FamousToggle, LinesButton, Switch, YearPicker } from "./switches";
import { chapterTone } from "@/lib/tree/tones";
import { YearRail } from "./year-rail";

type CanvasNode = PersonCardNode | ChapterBoxNode | RowLabelNode | EventCardNode | YearRuleNode;
// The year in a war's date as the card shows it: "21 Apr 1526", "c. 261 BCE".
const yearOfWhen = (when: string) => {
  const m = when.match(/(\d+)\s*(BCE)?\s*$/);
  return m ? (m[2] ? -Number(m[1]) : Number(m[1])) : NaN;
};

const nodeTypes = { person: PersonCard, chapter: ChapterBox, label: RowLabel, event: EventCard, rule: YearRule };
const SHEET = "(max-width: 767px)";
// Below this zoom, cards show only the name; further out, only the
// chapter covers are drawn.
const COMPACT_BELOW = 0.55;
const WORLD_BELOW = 0.2;
// A chapter box shows only its cover while it is shorter than this on screen.
const COVER_PX = 480;

// Two worlds are laid out at build time: the famous only (the default,
// shipped with the page) and everyone (fetched the first time it is
// wanted). Until it arrives, "all" is the famous world too.
export type Worlds = { all: CanvasWorld; famous: CanvasWorld };
export function TreeFlow({ famous }: { famous: CanvasWorld }) {
  const { all, loaded, loading, loadAll } = useAllWorld();
  const worlds = useMemo<Worlds>(() => ({ all: all ?? famous, famous }), [all, famous]);
  return (
    <ReactFlowProvider>
      <Inner worlds={worlds} loadAll={loadAll} loaded={loaded} loading={loading} />
    </ReactFlowProvider>
  );
}

// The world is laid out at build time; here it is drawn. A click on a card
// opens the panel and lights up that person's line. Wars live on their
// own page: a card's wars chip and the panel's war names go there.
function Inner({ worlds, loadAll, loaded, loading }: { worlds: Worlds; loadAll: () => Promise<CanvasWorld>; loaded: boolean; loading: boolean }) {
  const flow = useReactFlow<CanvasNode, Edge>();
  const router = useRouter();
  const params = useSearchParams();
  const [famousOnly, setFamousOnly] = useState(params.get("all") !== "1");
  const world = famousOnly ? worlds.famous : worlds.all;
  // Someone to fly to once the canvas has switched to everyone.
  const [pending, setPending] = useState<string | null>(null);
  // The guide drawer, and the chapters the reader has switched off.
  const [menuOpen, setMenuOpen] = useState(false);
  const [hiddenChapters, setHiddenChapters] = useState<Set<string>>(() => new Set());
  // One line per family (the default): a parent's children all hang from
  // one bar. ?lines=each draws a line to each child instead.
  const [oneLine, setOneLine] = useState(params.get("lines") !== "each");
  // One year to look at: ?year=1526 (negative for BCE). People alive then stay bright.
  const [year, setYear] = useState<number | null>(() => {
    const v = params.get("year");
    return v && !Number.isNaN(Number(v)) ? Number(v) : null;
  });
  const yearRange: [number, number] = [-3300, 1947];
  // Where a year falls on the canvas: between the two year rules around it.
  const yOfYear = useCallback(
    (y: number) => {
      const t = world.ticks;
      if (!t.length) return 0;
      if (y <= t[0].year) return t[0].y;
      for (let i = 1; i < t.length; i++) if (y <= t[i].year) return t[i - 1].y + ((y - t[i - 1].year) / (t[i].year - t[i - 1].year)) * (t[i].y - t[i - 1].y);
      return t[t.length - 1].y;
    },
    [world],
  );
  const alive = useCallback((n: TreeNode, y: number) => (n.span ? n.span[0] <= y && y <= n.span[1] : n.year !== undefined && Math.abs(n.year - y) <= 20), []);
  const yearNote = useMemo(() => {
    if (year === null) return undefined;
    const living = world.people.filter((n) => alive(n, year));
    // The wars that year, read off the living people's own war lists.
    const wars = new Set<string>();
    for (const n of living) for (const b of n.battles) if (yearOfWhen(b.when) === year) wars.add(b.id);
    return `${living.length} alive · ${wars.size} ${wars.size === 1 ? "war" : "wars"}`;
  }, [world, year, alive]);
  const toggleChapter = useCallback((id: string) => {
    setHiddenChapters((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);
  const fitAll = useCallback((duration = 500) => flow.fitView({ padding: 0.06, duration }), [flow]);
  const byId = useMemo(() => new Map(world.people.map((n) => [n.id, n])), [world]);
  const eventsById = useMemo(() => new Map(world.events.map((n) => [n.id, n])), [world]);
  // Which tree a person sits in, for lighting up their line.
  // Each card's own tree (its cards and lines), rebuilt from ids: the canvas
  // world does not carry a second copy of the cards.
  const treeOf = useMemo(() => {
    const m = new Map<string, Pick<Tree, "nodes" | "edges">>();
    for (const c of world.chapters)
      for (const t of c.trees) {
        const ids = new Set(t.nodes);
        const tree = { nodes: t.nodes.map((id) => byId.get(id)!).filter(Boolean), edges: world.edges.filter((e) => ids.has(e.source) && ids.has(e.target)) };
        for (const id of t.nodes) m.set(id, tree);
      }
    return m;
  }, [world, byId]);
  const [chosen, setChosen] = useState<string | null>(null);
  const [chosenEvent, setChosenEvent] = useState<string | null>(null);
  // The tour: one chapter walked stop by stop. ?tour=mughal&step=3 opens on a stop.
  const [tour, setTour] = useState<{ chapter: string; i: number } | null>(() => {
    const t = params.get("tour");
    if (!t) return null;
    const n = Number(params.get("step") ?? 1);
    return { chapter: `chapter:${t}`, i: Number.isNaN(n) ? 0 : Math.max(0, n - 1) };
  });
  const tourChapter = tour?.chapter ?? null;
  // The short tour is the famous canvas's; the full one walks everyone's.
  const tourSteps = useMemo(() => (tourChapter ? buildTour(world, tourChapter, famousOnly) : []), [world, tourChapter, famousOnly]);
  const tourAt = tour ? Math.min(tour.i, tourSteps.length) : 0;
  const step = tour && tourSteps.length ? tourSteps[tourAt] : undefined;
  // The card lit up: the chosen one, else the tour's stop.
  const focus = chosen ?? (step && (step.kind === "person" || step.kind === "war") ? step.focus : null);
  const tourEvent = step?.kind === "event" ? step.focus : null;
  const focusEvent = chosenEvent ?? tourEvent;
  // The canvas ends a little past its content: no panning off into nothing.
  const extent = useMemo<[[number, number], [number, number]]>(() => {
    const top = Math.min(0, ...world.chapters.map((c) => c.y), ...world.ticks.map((t) => t.y));
    // Plenty of empty room each way: the reader can drift well past the
    // last card and still finds a wall before the map is lost.
    return [
      [-6000, top - 4000],
      [world.w + 6000, world.h + 4000],
    ];
  }, [world]);
  const [detail, setDetail] = useState<Detail>("full");

  // Which chapter boxes are too small on screen to show their cards.
  const [coveredKey, setCoveredKey] = useState("");
  const covered = useMemo(() => new Set(coveredKey.split("|").filter(Boolean)), [coveredKey]);
  const [far, setFar] = useState(false);
  // A small card with the basics while the pointer rests on a card.
  const [hover, setHover] = useState<{ id: string } | null>(null);
  const hoverId = hover?.id ?? null;
  // While a card's own wars list is open, the quick-look card steps aside.
  const [quiet, setQuiet] = useState(false);
  const related = useMemo(() => {
    if (!focus) return null;
    const t = treeOf.get(focus);
    return t ? relatedTo(t, focus) : { near: new Set([focus]), line: new Set<string>() };
  }, [treeOf, focus]);

  // The cards' data objects change only with the world and the zoom, so a
  // click or a hover re-renders the chosen cards, not every card on screen.
  const baseNodes = useMemo<CanvasNode[]>(() => {
    const out: CanvasNode[] = world.chapters.map(
      (c) =>
        ({
          id: c.id,
          type: "chapter" as const,
          position: { x: c.x, y: c.y },
          width: c.w,
          height: c.h,
          data: { title: c.title, years: c.years, hook: c.hook, portraits: c.portraits, width: c.w, height: c.h, detail: covered.has(c.id) ? "world" : detail, shape: c.shape, order: c.order, years_: world.ticks.filter((t) => t.y > c.y + 200 && t.y < c.y + c.h - 40).map((t) => ({ y: t.y - c.y, label: t.label })) },
          hidden: hiddenChapters.has(c.id),
          selectable: false,
          focusable: false,
          draggable: false,
          zIndex: -3,
        }) as ChapterBoxNode,
    );
    for (const n of world.people) {
      out.push({
        id: n.id,
        type: "person" as const,
        position: { x: n.x, y: n.y },
        width: n.w,
        height: n.h,
        data: { ...n, detail },
        hidden: covered.has(world.chapterOf[n.id]) || hiddenChapters.has(world.chapterOf[n.id]),
        draggable: false,
        connectable: false,
      });
    }
    for (const ev of world.events) {
      out.push({ id: ev.id, type: "event" as const, position: { x: ev.x, y: ev.y }, width: ev.w, height: ev.h, data: { ...ev, detail }, hidden: covered.has(world.chapterOf[ev.id]) || hiddenChapters.has(world.chapterOf[ev.id]), draggable: false, connectable: false } as EventCardNode);
    }
    // Year rules run behind everything, from the left margin across every column.
    for (const t of world.ticks) {
      out.push({ id: `rule:${t.year}`, type: "rule" as const, position: { x: -320, y: t.y }, data: { label: t.label, width: world.w + 400, detail: far ? "world" : detail, labelled: false }, selectable: false, focusable: false, draggable: false, zIndex: -5 } as YearRuleNode);
    }
    for (const c of world.chapters) {
      for (const lb of c.labels) out.push({ id: lb.id, type: "label" as const, position: { x: lb.x, y: lb.y }, data: { text: lb.text, note: lb.note }, hidden: covered.has(c.id) || hiddenChapters.has(c.id), selectable: false, focusable: false, draggable: false } as RowLabelNode);
    }
    return out;
  }, [world, detail, covered, far, hiddenChapters]);
  const treeNodes = useMemo<CanvasNode[]>(() => {
    const out: CanvasNode[] = baseNodes.map((n) =>
        n.type === "person"
          ? { ...n, selected: n.id === focus, className: related !== null ? (related.near.has(n.id) ? "near" : related.line.has(n.id) ? "line" : "faded") : year !== null ? (alive(n.data as unknown as TreeNode, year) ? undefined : "faded") : tourEvent ? "faded" : undefined }
          : n.type === "event"
            ? { ...n, selected: n.id === focusEvent, className: (year !== null && related === null && Math.abs((n.data as EventCardData).year - year) > 2) || (tourEvent !== null && n.id !== tourEvent) ? "faded" : undefined }
            : n,
    );
    // The chosen year as a solid line right across the canvas.
    if (year !== null) out.push({ id: "rule:this-year", type: "rule" as const, position: { x: -320, y: yOfYear(year) }, data: { label: year < 0 ? `${-year} BCE` : `${year}`, width: world.w + 400, detail: far ? "world" : detail, labelled: true, accent: true }, selectable: false, focusable: false, draggable: false, zIndex: 20 } as YearRuleNode);
    return out;
  }, [baseNodes, focus, focusEvent, tourEvent, related, year, alive, yOfYear, world.w, far, detail]);
  // The bar each parent's children hang from, just above the highest child.
  const busOf = useMemo(() => {
    const m = new Map<string, number>();
    if (!oneLine) return m;
    for (const e of world.edges) {
      if (e.kind !== "child" || e.route) continue;
      const kid = byId.get(e.target);
      if (!kid) continue;
      const y = kid.y - 36 - (e.lane ?? 0) * 24;
      m.set(e.source, Math.min(m.get(e.source) ?? Infinity, y));
    }
    return m;
  }, [world, byId, oneLine]);
  // For a ruler whose spouse cards sit beside them: the last of those cards,
  // which a marriage line to someone further right starts from, so it does
  // not run under the spouse cards.
  const lastConsort = useMemo(() => {
    const m = new Map<string, TreeNode>();
    for (const n of world.people) if (n.spouseOf && (!m.has(n.spouseOf) || n.x > m.get(n.spouseOf)!.x)) m.set(n.spouseOf, n);
    return m;
  }, [world]);
  // Whether a straight line crosses a card (Liang–Barsky).
  const crosses = (x1: number, y1: number, x2: number, y2: number, r: { x: number; y: number; w: number; h: number }) => {
    let t0 = 0;
    let t1 = 1;
    const dx = x2 - x1;
    const dy = y2 - y1;
    for (const [p, q] of [[-dx, x1 - r.x], [dx, r.x + r.w - x1], [-dy, y1 - r.y], [dy, r.y + r.h - y1]]) {
      if (p === 0) {
        if (q < 0) return false;
        continue;
      }
      const t = q / p;
      if (p < 0) {
        if (t > t1) return false;
        if (t > t0) t0 = t;
      } else {
        if (t < t0) return false;
        if (t < t1) t1 = t;
      }
    }
    return t0 < t1;
  };
  const treeEdges = useMemo<Edge[]>(() => {
    return world.edges.map((e) => {
        // Sideways lines (marriage, a far-off second parent) leave and enter
        // the two sides that face each other.
        const sideways = e.kind === "marriage" || (e.route === "link" && e.kind !== "next");
        let source = e.source;
        const s0 = byId.get(e.source);
        const t0 = byId.get(e.target);
        if (e.kind === "marriage" && s0 && t0 && !t0.spouseOf && t0.x > s0.x) {
          const last = lastConsort.get(e.source);
          if (last && last.x < t0.x) source = last.id;
        }
        const s = byId.get(source);
        const leftward = sideways && s && t0 ? t0.x + t0.w / 2 < s.x + s.w / 2 : false;
        // A spouse in a row below (a widow who ruled next) is joined by a
        // bracket down the left of both cards, not a diagonal across the tree.
        const stacked = e.kind === "marriage" && s && t0 ? Math.abs(t0.y + t0.h / 2 - (s.y + s.h / 2)) > Math.min(s.h, t0.h) : false;
        const bracket = stacked && s && t0 ? Math.min(s.x, t0.x) - 28 : undefined;
        // A marriage line with cards in the way dips under them.
        let detour: number | undefined;
        if (e.kind === "marriage" && s && t0 && !stacked) {
          const [x1, y1, x2, y2] = leftward ? [s.x, s.y + s.h / 2, t0.x + t0.w, t0.y + t0.h / 2] : [s.x + s.w, s.y + s.h / 2, t0.x, t0.y + t0.h / 2];
          const ch = world.chapterOf[s.id];
          let bottom = -Infinity;
          for (const c of world.people) if (c.id !== s.id && c.id !== t0.id && world.chapterOf[c.id] === ch && crosses(x1, y1, x2, y2, c)) bottom = Math.max(bottom, c.y + c.h);
          if (bottom > -Infinity) detour = Math.max(bottom, s.y + s.h, t0.y + t0.h) + 18;
        }
        // A stacked sibling's line belongs to the parent (via) as much as to
        // the card above it.
        const owner = e.via ?? e.source;
        const near = related !== null && (owner === focus || e.source === focus || e.target === focus);
        // Resting on a card lights its own lines so they can be followed
        // through the crowd of other families' lines.
        const hot = !near && hoverId !== null && (owner === hoverId || e.source === hoverId || e.target === hoverId);
        const line = related !== null && !near && e.kind !== "marriage" && (related.near.has(e.source) || related.line.has(e.source)) && (related.near.has(e.target) || related.line.has(e.target));
        // Labels on the lines of the chosen or hovered person: what each
        // child is to them, and "married" on the line to a spouse.
        const mine = owner === focus || owner === hoverId;
        const child = e.kind === "child" && mine ? byId.get(e.target) : undefined;
        const label = child ? (child.role === "princess" ? "daughter" : child.role === "person" ? "child" : "son") : undefined;
        const lit = near || hot;
        return {
          id: e.id,
          source,
          target: e.target,
          // A "next ruler" line (no family link recorded) drops like a
          // family line but dashed; a far-off second parent is a dashed curve.
          type: e.kind === "marriage" ? "marriage" : e.route === "stack" ? "stack" : e.route === "link" && e.kind !== "next" ? "link" : "family",
          sourceHandle: sideways ? (stacked || leftward ? "ls" : "r") : undefined,
          targetHandle: sideways ? (leftward && !stacked ? "rt" : "l") : undefined,
          label: e.kind === "next" && mine ? "next ruler" : e.tradition && mine && label ? `${label} (as old books say)` : e.adopted && mine && label ? `adopted ${label}` : label,
          hidden: covered.has(world.chapterOf[e.source]) || hiddenChapters.has(world.chapterOf[e.source]),
          markerStart: e.kind !== "marriage" ? (lit ? MARKER.dotHot : MARKER.dot) : undefined,
          markerEnd: e.kind !== "marriage" ? (lit ? MARKER.arrowHot : MARKER.arrow) : undefined,
          data: { lane: e.lane, fan: e.kind === "next" ? undefined : e.fan, trunk: detail !== "full", bus: oneLine && e.kind === "child" && !e.route ? busOf.get(e.source) : undefined, detour, bracket },
          className: `tree-edge ${e.kind === "marriage" ? "marriage" : ""} ${e.route === "link" || e.tradition || e.adopted ? "link" : ""} ${near ? "near" : hot ? "hot" : line ? "line" : related !== null ? "faded" : ""}`,
          selectable: false,
          focusable: false,
        };
      });
  }, [world, focus, related, byId, hoverId, detail, covered, hiddenChapters, oneLine, busOf, lastConsort]);

  const fitChapter = useCallback(
    (id: string) => {
      const c = world.chapters.find((x) => x.id === id);
      if (!c) return;
      setChosen(null);
      setChosenEvent(null);
      // Fit the box, but never so far out that only the cover shows: a tall
      // chapter opens at its top, where the oldest people are.
      const left = window.matchMedia(SHEET).matches ? 16 : 380;
      const vw = window.innerWidth - left - 24;
      const vh = window.innerHeight - 48;
      // Never so far out that the box folds to its cover.
      // A huge box is not shrunk to fit: it opens at a readable zoom on its founder.
      const zoom = Math.max(0.32, (COVER_PX + 60) / c.h, Math.min(vw / c.w, vh / c.h) * 0.96);
      // A box wider than the screen opens on its first tree's founder, not
      // on the empty corner of the box; lanes and rows start at the left.
      const root = c.trees[0] ? byId.get(c.trees[0].root) : undefined;
      const focusX = root ? root.x + root.w / 2 : c.x + c.w / 2;
      const centred = left + vw / 2 - focusX * zoom;
      const x = Math.max(Math.min(centred, left + 24 - c.x * zoom), left + vw - 24 - (c.x + c.w) * zoom);
      const y = 76 - c.y * zoom;
      flow.setViewport({ x, y, zoom }, { duration: 700 });
    },
    [world, flow, byId],
  );
  const jump = useCallback(
    (id: string, zoom = 1) => {
      const n = byId.get(id) ?? eventsById.get(id);
      if (!n) return;
      if (byId.has(id)) {
        setChosen(id);
        setChosenEvent(null);
      } else {
        setChosenEvent(id);
        setChosen(null);
      }
      // On a phone the panel is a sheet over the lower half, so the card is
      // brought to the upper part of the screen instead of the centre.
      const dy = window.matchMedia(SHEET).matches ? (window.innerHeight * 0.22) / zoom : 0;
      flow.setCenter(n.x + n.w / 2, n.y + n.h / 2 + dy, { zoom, duration: 600 });
    },
    [byId, eventsById, flow],
  );
  // Show everyone, then fly to one card (a hidden relative, a search hit).
  const showAll = useCallback(
    (id?: string) => {
      loadAll().then(() => {
        setFamousOnly(false);
        if (id) setPending(id);
      });
    },
    [loadAll],
  );
  // Opened with ?all=1: fetch everyone, then fit the bigger canvas.
  const startAll = useRef(!famousOnly);
  useEffect(() => {
    if (!startAll.current) return;
    startAll.current = false;
    loadAll().then(() => setTimeout(() => fitAll(0), 150));
  }, [loadAll, fitAll]);
  useEffect(() => {
    if (!pending || !byId.has(pending)) return;
    const t = setTimeout(() => {
      jump(pending);
      setPending(null);
    }, 50);
    return () => clearTimeout(t);
  }, [pending, byId, jump]);
  // When chapters are switched on or off, the view fits what is left.
  const firstFit = useRef(true);
  useEffect(() => {
    if (firstFit.current) {
      firstFit.current = false;
      return;
    }
    const shown = world.chapters.filter((c) => !hiddenChapters.has(c.id)).map((c) => ({ id: c.id }));
    if (shown.length) flow.fitView({ nodes: shown, padding: 0.06, duration: 500 });
  }, [hiddenChapters, world, flow]);
  // Picking a year clears any chosen card and brings that year's line into view.
  const pickYear = useCallback(
    (y: number | null) => {
      setYear(y);
      setChosen(null);
      setChosenEvent(null);
      if (y === null) return;
      const { zoom } = flow.getViewport();
      flow.setCenter(world.w / 2, yOfYear(y), { zoom: Math.max(zoom, 0.12), duration: 500 });
    },
    [flow, world.w, yOfYear],
  );
  const toggleFamous = useCallback(
    (on: boolean) => {
      const go = () => {
        setFamousOnly(on);
        setChosen(null);
        setChosenEvent(null);
        setTimeout(() => fitAll(600), 50);
      };
      if (on) go();
      else loadAll().then(go);
    },
    [fitAll, loadAll],
  );
  // The tour. Starting one closes the drawer and the year view; each stop
  // clears the chosen card so the stop's own card is the one lit up.
  const startTour = useCallback((chapterId: string) => {
    setTour({ chapter: chapterId, i: 0 });
    setChosen(null);
    setChosenEvent(null);
    setMenuOpen(false);
    setYear(null);
  }, []);
  const goTo = useCallback((i: number) => {
    setChosen(null);
    setChosenEvent(null);
    setTour((t) => (t ? { ...t, i: Math.max(0, i) } : t));
  }, []);
  const endTour = useCallback(() => {
    setTour(null);
    setChosen(null);
    setChosenEvent(null);
  }, []);
  // Short to full or back: the same stop where it exists, else the nearest year.
  const setTourShort = useCallback(
    (short: boolean) => {
      if (!tour) return;
      const apply = (w: CanvasWorld) => {
        const next = buildTour(w, tour.chapter, short);
        const cur = tourSteps[tourAt];
        let i = cur ? next.findIndex((s) => s.key === cur.key) : 0;
        if (i < 0 && cur) i = Math.max(0, next.findIndex((s) => s.year >= cur.year));
        setTour({ chapter: tour.chapter, i: Math.max(0, i) });
        setFamousOnly(short);
        setChosen(null);
        setChosenEvent(null);
      };
      if (short) apply(worlds.famous);
      else loadAll().then(apply);
    },
    [tour, tourSteps, tourAt, worlds, loadAll],
  );
  // Each stop: the chapter opens on its box, a person or war flies to the
  // card, which lands above the bar along the bottom.
  // (A moment later: on a fresh load, or after a switch to everyone, the
  // canvas fits itself first and would undo the flight.)
  useEffect(() => {
    if (!step) return;
    const t = setTimeout(() => {
      if (step.kind === "chapter") {
        fitChapter(step.focus);
        return;
      }
      const n = byId.get(step.focus) ?? eventsById.get(step.focus);
      if (!n) return;
      const zoom = 0.9;
      flow.setCenter(n.x + n.w / 2, n.y + n.h / 2 + 90 / zoom, { zoom, duration: 650 });
    }, 260);
    return () => clearTimeout(t);
  }, [step, byId, eventsById, flow, fitChapter]);
  // The address follows the tour, so a stop can be shared.
  useEffect(() => {
    const url = new URL(window.location.href);
    const had = url.searchParams.has("tour");
    if (tour) {
      url.searchParams.set("tour", chapterSlug(tour.chapter));
      url.searchParams.set("step", String(tourAt + 1));
    } else if (had) {
      url.searchParams.delete("tour");
      url.searchParams.delete("step");
    } else return;
    window.history.replaceState(window.history.state, "", url);
  }, [tour, tourAt]);

  // A link from a page opens with that person, event or chapter in view;
  // someone not among the famous brings everyone with them.
  const wanted = params.get("focus");
  useEffect(() => {
    if (!wanted) return;
    const t = setTimeout(() => {
      if (byId.has(wanted) || eventsById.has(wanted)) jump(wanted);
      else if (wanted.startsWith("chapter:")) fitChapter(wanted);
      else loadAll().then((w) => {
          if (w.people.some((n) => n.id === wanted) || w.events.some((n) => n.id === wanted)) showAll(wanted);
        });
    }, 150);
    return () => clearTimeout(t);
    // Runs once per link: the worlds change when everyone loads, and that must not re-fly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted]);
  // What the search box can find: everyone (once loaded), every war, every chapter.
  const findItems = useMemo<FindItem[]>(() => {
    const out: FindItem[] = [];
    const seen = new Set<string>();
    for (const n of worlds.all.people) {
      if (seen.has(n.id)) continue;
      seen.add(n.id);
      out.push({ id: n.id, name: n.name, otherNames: [...(n.otherNames ?? []), ...(n.epithet ? [n.epithet] : []), ...(n.rankWord ? [`${n.rankWord} ${n.name}`] : [])], note: n.ruled ? n.ruled.replace(/^Ruled\s+/, "ruled ") : n.lived, kind: "person" });
    }
    for (const n of worlds.all.people)
      for (const b of n.battles) {
        if (seen.has(b.id)) continue;
        seen.add(b.id);
        out.push({ id: b.id, name: b.name, note: b.when, kind: "war", href: `/wars#${idToSlug(b.id)}` });
      }
    for (const c of worlds.all.chapters) out.push({ id: c.id, name: c.title, note: c.years, kind: "chapter" });
    return out;
  }, [worlds]);
  const pickFound = useCallback(
    (it: FindItem) => {
      setMenuOpen(false);
      if (it.kind === "chapter") {
        if (hiddenChapters.has(it.id)) toggleChapter(it.id);
        setTimeout(() => fitChapter(it.id), hiddenChapters.has(it.id) ? 80 : 0);
      } else if (it.kind === "war") router.push(it.href!);
      else if (byId.has(it.id)) jump(it.id);
      else showAll(it.id);
    },
    [hiddenChapters, toggleChapter, fitChapter, router, byId, jump, showAll],
  );

  // Opened with ?year=: start on that year, close enough to read the cards.
  const startYear = useRef(year);
  useEffect(() => {
    const y = startYear.current;
    if (y === null) return;
    const t = setTimeout(() => flow.setCenter(world.w / 2, yOfYear(y), { zoom: 0.18, duration: 0 }), 200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement | null)?.tagName === "INPUT") return;
      if (e.key === "Escape") {
        if (tour && !chosen && !chosenEvent && !menuOpen) endTour();
        setChosen(null);
        setChosenEvent(null);
        setMenuOpen(false);
      }
      if (e.key === "f" || e.key === "F") fitAll();
      // On the tour the arrow keys step through it.
      if (tour && e.key === "ArrowRight") goTo(Math.min(tourAt + 1, tourSteps.length));
      if (tour && e.key === "ArrowLeft") goTo(tourAt - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [flow, fitAll, tour, tourAt, tourSteps.length, goTo, endTour, chosen, chosenEvent, menuOpen]);

  const onMove = useCallback((_: unknown, vp: Viewport) => {
    const next: Detail = vp.zoom < COMPACT_BELOW ? "compact" : "full";
    setDetail((d) => (d === next ? d : next));
    setFar(vp.zoom < WORLD_BELOW);
    // Boxes too small on screen fold up to their covers; big ones stay open.
    const key = world.chapters
      .filter((c) => vp.zoom * c.h < COVER_PX)
      .map((c) => c.id)
      .join("|");
    setCoveredKey((k) => (k === key ? k : key));
  }, [world]);
  const onNodeClick: NodeMouseHandler<CanvasNode> = useCallback(
    (_, n) => {
      if (n.type === "person") {
        setChosen(n.id);
        setChosenEvent(null);
      }
      if (n.type === "event") {
        setChosenEvent(n.id);
        setChosen(null);
      }
      if (n.type === "chapter" || n.type === "label" || n.type === "rule") {
        setChosen(null);
        setChosenEvent(null);
      }
      // Zoomed right out, a tap on a chapter's cover opens that chapter.
      if (n.type === "chapter" && covered.has(n.id)) fitChapter(n.id);
    },
    [covered, fitChapter],
  );
  const onPaneClick = useCallback(
    (ev: React.MouseEvent) => {
      // Zoomed right out, a click on a chapter cover opens that chapter.
      if (covered.size) {
        const pos = flow.screenToFlowPosition({ x: ev.clientX, y: ev.clientY });
        const hit = world.chapters.find((c) => covered.has(c.id) && pos.x >= c.x && pos.x <= c.x + c.w && pos.y >= c.y && pos.y <= c.y + c.h);
        if (hit) {
          fitChapter(hit.id);
          return;
        }
      }
      setChosen(null);
      setChosenEvent(null);
    },
    [covered, flow, world, fitChapter],
  );
  // Double-click: a chapter box flies to that chapter, a card zooms in on itself.
  const onNodeDoubleClick: NodeMouseHandler<CanvasNode> = useCallback(
    (_, n) => {
      if (n.type === "chapter") fitChapter(n.id);
      else if (n.type === "person" || n.type === "event") jump(n.id, 1.3);
    },
    [jump, fitChapter],
  );
  const onNodeEnter: NodeMouseHandler<CanvasNode> = useCallback((_, n) => {
    if (n.type !== "person" || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    setHover({ id: n.id });
  }, []);
  const onNodeLeave: NodeMouseHandler<CanvasNode> = useCallback(() => setHover(null), []);
  const hoverNode = hover && hover.id !== chosen && !quiet ? byId.get(hover.id) : undefined;
  // Nodes are controlled, so keyboard selection (Tab, Enter) arrives here.
  const onNodesChange: OnNodesChange<CanvasNode> = useCallback((changes) => {
    for (const c of changes) if (c.type === "select" && c.selected && c.id.startsWith("person:")) setChosen(c.id);
  }, []);

  const chosenNode: TreeNode | undefined = chosen ? byId.get(chosen) : undefined;
  const chosenCard: EventCardData | undefined = chosenEvent ? eventsById.get(chosenEvent) : undefined;

  return (
    <div className="fixed inset-0 bg-bg">
      <QuietContext value={setQuiet}>
      <ShowAllContext value={showAll}>
      <TourContext value={startTour}>
      <ReactFlow
        proOptions={{ hideAttribution: true }}
        nodes={treeNodes}
        edges={treeEdges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onNodeMouseEnter={onNodeEnter}
        onNodeMouseLeave={onNodeLeave}
        fitView
        fitViewOptions={{ padding: 0.06 }}
        minZoom={0.03}
        maxZoom={2.5}
        translateExtent={extent}
        onMove={onMove}
        onNodeClick={onNodeClick}
        onNodeDoubleClick={onNodeDoubleClick}
        onPaneClick={onPaneClick}
        nodesDraggable={false}
        onlyRenderVisibleElements
        nodesConnectable={false}
        elementsSelectable
        elevateEdgesOnSelect={false}
        nodesFocusable
        edgesFocusable={false}
        zoomOnDoubleClick={false}
        selectionOnDrag={false}
        defaultEdgeOptions={{ type: "smoothstep" }}
        className="tree-flow"
        aria-label="The family trees of India's rulers, oldest at the top. Use the text version for a list."
      >
        <TreeMarkers />
        <Background variant={BackgroundVariant.Dots} gap={22} size={1.6} />
        <YearRail ticks={world.ticks} ages={world.ages} mark={year !== null ? { y: yOfYear(year), label: year < 0 ? `${-year} BCE` : `${year}` } : undefined} />
        <Controls showInteractive={false} position="bottom-left" />
        {/* The left column: the guide card, and under it the quick look at
            whichever card the pointer rests on, so the tree itself is never
            covered near the pointer. */}
        {/* Top left: the menu button and the two switches. The guide itself
            (search, chapters, key) lives in a drawer, out of the way. */}
        <FlowPanel position="top-left" className="!m-3 flex flex-col items-start gap-2 md:!ml-[104px]">
          <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-border bg-card/92 p-1.5 shadow-[0_8px_24px_-12px_rgb(0_0_0/0.4)] backdrop-blur-md">
            <button type="button" onClick={() => setMenuOpen((o) => !o)} aria-label="Menu" aria-expanded={menuOpen} className="grid size-9 place-items-center rounded-xl transition-colors hover:bg-fg/8">
              <Menu className="size-5" aria-hidden="true" />
            </button>
            <span className="pr-1 text-sm font-semibold tracking-tight max-sm:hidden">Vanshavali</span>
            <Switch current="people" compact />
          </div>
        </FlowPanel>
        {/* The quick look at whichever card the pointer rests on: top right,
            one fixed size, in ink so it reads as a note and not as a card;
            it steps left when the details panel is open on that side. */}
        {hoverNode && !menuOpen && (
          <FlowPanel position={chosenNode || chosenCard ? "bottom-right" : "top-right"} className={`!m-3 max-md:hidden ${chosenNode || chosenCard ? "md:!mr-[24rem]" : ""}`}>
            <HoverCard node={hoverNode} />
          </FlowPanel>
        )}
      </ReactFlow>
      </TourContext>
      </ShowAllContext>
      </QuietContext>
      {menuOpen && (
        <>
        <button type="button" aria-label="Close the menu" onClick={() => setMenuOpen(false)} className="absolute inset-0 z-[15] !cursor-default bg-fg/10" />
        <aside aria-label="Guide" className="panel-in absolute inset-y-3 left-3 z-20 flex md:left-[104px] w-[min(21rem,calc(100vw-24px))] flex-col overflow-x-hidden overflow-y-auto rounded-2xl border border-border bg-card p-4 shadow-[0_16px_48px_-20px_rgb(0_0_0/0.5)]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs text-muted">Vanshavali · the history of India</p>
              <h1 className="mt-0.5 flex items-center gap-2 text-lg font-semibold tracking-tight">
                <Crown className="size-5 text-accent" aria-hidden="true" />
                India&apos;s story, one canvas
              </h1>
            </div>
            <button type="button" onClick={() => setMenuOpen(false)} aria-label="Close" className="-mt-1 -mr-2 grid size-9 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-fg/8 hover:text-fg">
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>
          <p className="mt-1 text-[13px] text-muted">Oldest at the top. Zoom in on a chapter to see its people. Click a card to see who they were, or take a chapter&apos;s tour.</p>
          <Switch current="people" />
          <FamousToggle on={famousOnly} onChange={toggleFamous} note={loading ? "Loading everyone…" : `${worlds.famous.people.length} people to remember`} />
          <LinesButton one={oneLine} onChange={setOneLine} />
          <YearPicker year={year} range={yearRange} note={yearNote} onChange={pickYear} />
          <div className="mt-3">
            <Find items={findItems} onPick={pickFound} onFocus={loaded ? undefined : () => void loadAll()} />
          </div>
          {/* The chapters, oldest first: the name flies to the box, the eye shows or hides it. */}
          <div className="mt-4 flex items-baseline justify-between gap-3">
            <p className="text-[11px] font-semibold tracking-wider text-muted uppercase">Chapters</p>
            {hiddenChapters.size > 0 ? (
              <button type="button" onClick={() => setHiddenChapters(new Set())} className="text-[12px] font-medium text-accent hover:underline underline-offset-4">
                Show all
              </button>
            ) : (
              <button type="button" onClick={() => setHiddenChapters(new Set(world.chapters.slice(1).map((c) => c.id)))} className="text-[12px] font-medium text-muted hover:text-fg hover:underline underline-offset-4">
                Show one at a time
              </button>
            )}
          </div>
          <ol className="mt-1.5 grid grid-cols-[minmax(0,1fr)] gap-0.5" aria-label="Chapters">
            {world.chapters.map((c) => {
              const off = hiddenChapters.has(c.id);
              return (
                <li key={c.id} className={`flex items-center gap-1 rounded-lg ${off ? "opacity-55" : ""}`}>
                  <button type="button" onClick={() => { if (off) toggleChapter(c.id); setMenuOpen(false); setTimeout(() => fitChapter(c.id), off ? 80 : 0); }} className="flex min-w-0 flex-1 items-baseline justify-between gap-3 overflow-hidden rounded-lg px-2 py-1 text-left text-[13px] transition-colors hover:bg-fg/6">
                    <span className="flex min-w-0 items-baseline gap-2">
                      <span className="inline-block size-2.5 shrink-0 translate-y-px rounded-full" style={{ background: chapterTone(c.order).dot }} aria-hidden="true" />
                      <span className="min-w-0 truncate font-medium">{c.title}</span>
                    </span>
                    <span className="shrink-0 text-[11px] text-muted tabular-nums">{c.years}</span>
                  </button>
                  <Tip content="Take the tour">
                    <button type="button" onClick={() => { if (off) toggleChapter(c.id); startTour(c.id); }} aria-label={`Take the tour of ${c.title}`} className="grid size-8 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-fg/8 hover:text-fg">
                      <Footprints className="size-4" aria-hidden="true" />
                    </button>
                  </Tip>
                  <button type="button" onClick={() => toggleChapter(c.id)} aria-pressed={!off} aria-label={off ? `Show ${c.title}` : `Hide ${c.title}`} className="grid size-8 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-fg/8 hover:text-fg">
                    {off ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
                  </button>
                </li>
              );
            })}
          </ol>
          {/* Other ways in: the map, the whole thing as text, what changed. */}
          <nav aria-label="More" className="mt-4 flex flex-wrap gap-x-3 gap-y-1 text-[12px] font-medium">
            <Link href="/map" className="inline-flex items-center gap-1 text-muted hover:text-fg hover:underline underline-offset-4">
              <MapPin className="size-3.5" aria-hidden="true" />
              Map
            </Link>
            <Link href="/text" className="inline-flex items-center gap-1 text-muted hover:text-fg hover:underline underline-offset-4">
              <ListTree className="size-3.5" aria-hidden="true" />
              Text version
            </Link>
            <Link href="/changes" className="inline-flex items-center gap-1 text-muted hover:text-fg hover:underline underline-offset-4">
              <History className="size-3.5" aria-hidden="true" />
              What changed
            </Link>
          </nav>
          <ul className="mt-4 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted" aria-label="Key">
            <li className="inline-flex items-center gap-1.5">
              <span className="inline-block size-3 rounded-full border border-emperor-line bg-emperor-bg" /> Emperor
            </li>
            <li className="inline-flex items-center gap-1.5">
              <span className="inline-block size-3 rounded-full border border-prince-line bg-prince-bg" /> Prince
            </li>
            <li className="inline-flex items-center gap-1.5">
              <span className="inline-block size-3 rounded-full border border-princess-line bg-princess-bg" /> Princess
            </li>
            <li className="inline-flex items-center gap-1.5">
              <span className="inline-block size-3 rounded-full border border-consort-line bg-consort-bg" /> Queen or Empress
            </li>
            <li className="inline-flex items-center gap-1">
              <Swords className="size-3.5 text-bad" aria-hidden="true" /> wars fought (tap to see them)
            </li>
          </ul>
        </aside>
        </>
      )}
      {tour && tourSteps.length > 0 && (() => {
        const c = world.chapters.find((x) => x.id === tour.chapter)!;
        const after = nextChapter(world, tour.chapter);
        return <TourBar title={c.title} order={c.order} steps={tourSteps} i={tourAt} short={famousOnly} onStep={goTo} onShort={setTourShort} onClose={endTour} next={after ? { id: after.id, title: after.title } : undefined} onNext={startTour} quizHref={`/quiz/?chapter=${chapterSlug(tour.chapter)}`} />;
      })()}
      {chosenNode && <Panel node={chosenNode} onClose={() => setChosen(null)} onJump={jump} />}
      {chosenCard && <EventPanel card={chosenCard} chapter={chapterFor(world, chosenCard.id)?.title} onClose={() => setChosenEvent(null)} />}
    </div>
  );
}

export type { Node };
