"use client";

import "@xyflow/react/dist/style.css";
import { Background, BackgroundVariant, Controls, Handle, Panel as FlowPanel, PanOnScrollMode, Position, ReactFlow, ReactFlowProvider, useReactFlow, type Node, type NodeMouseHandler, type NodeProps, type Viewport } from "@xyflow/react";
import { Swords, X } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { YearRule, YearRuleAcross, type YearRuleAcrossNode, type YearRuleNode } from "@/app/_tree/chapter-nodes";
import type { Detail } from "@/app/_tree/nodes";
import { DirectionButton, FamousToggle } from "@/app/_tree/switches";
import { SearchModal, useSearchShortcut } from "@/app/_tree/search-modal";
import { useDrawer, useLinger } from "@/app/_tree/use-drawer";
import { Navbar, NAV_H } from "@/components/navbar";
import type { FindItem } from "@/lib/search";
import { YearRail } from "@/app/_tree/year-rail";
import { ageOf } from "@/lib/tree/timeline";
import type { WarMap, WarPos } from "@/lib/tree/warmap";
import type { WarCard as WarCardData } from "@/lib/tree/wars";
import { WarPeek, WarStory } from "./war-card";

// The wars timeline: every war as a card at its year along one axis, the
// years pinned on a rail. Years down the page (rail at the left, the wheel
// scrolls down the years) or across it (rail along the bottom, the wheel
// scrolls across); pinch or ctrl-wheel zooms. A click opens the full
// two-sided card in the panel.
export type WarMaps = { down: WarMap; downTop: WarMap; across: WarMap; acrossTop: WarMap };
export type Period = { id: string; title: string; years: string; order: number; first: string; firstTop?: string };
type WarNodeData = WarCardData & WarPos;
type WarNode = Node<WarNodeData & { detail: Detail; dim?: boolean }, "war">;
type SpineNode = Node<{ height: number }, "spine">;
type CanvasNode = WarNode | SpineNode | YearRuleNode | YearRuleAcrossNode;
const COMPACT_BELOW = 0.55;
const SHEET = "(max-width: 767px)";
const RAIL = 104; // the pinned rail's width on desktop
const treeHref = (id: string) => `/?focus=${id}`;
const hide = "!h-px !w-px !min-h-0 !min-w-0 !border-0 !opacity-0";
const yearText = (y: number) => (y < 0 ? `${-y} BCE` : `${y}`);

function Spine({ data }: NodeProps<SpineNode>) {
  return <div className="pointer-events-none w-0.5 rounded-full bg-fg/15" style={{ height: data.height }} />;
}

// A war card: the year, the name, and who fought whom and won, in one line.
function War({ data, selected }: NodeProps<WarNode>) {
  const compact = data.detail !== "full";
  const [a, b] = data.sides;
  const winners = data.sides.filter((s) => s.result === "won").map((s) => s.label);
  const result = winners.length ? `${winners.join(" and ")} won` : data.sides.some((s) => s.result === "draw") ? "no clear winner" : "who won: NA";
  const c = "var(--accent)";
  return (
    <div
      className={`card-in relative flex h-full flex-col justify-center rounded-2xl border bg-card py-2 pr-4 pl-5 shadow-[0_1px_2px_rgb(0_0_0/0.05),0_10px_24px_-18px_rgb(0_0_0/0.35)] transition-[box-shadow,transform,opacity] duration-200 hover:-translate-y-px ${selected ? "!border-accent ring-3 ring-accent/30" : "border-border"} ${data.dim ? "opacity-30" : ""}`}
      style={{ width: data.w, height: data.h, borderLeft: `5px solid ${c}`, ...(data.top ? { boxShadow: `inset 0 0 0 1px color-mix(in oklch, ${c} 35%, transparent)` } : {}) }}
    >
      <Handle type="target" position={Position.Left} className={hide} />
      {compact ? (
        <>
          <p className="text-[15px] leading-none font-bold tabular-nums" style={{ color: c }}>{yearText(data.year)}</p>
          <p className="mt-1 line-clamp-2 text-[21px] leading-[1.1] font-bold tracking-tight">{data.name}</p>
        </>
      ) : (
        <>
          <p className="flex items-center gap-2 text-[11px] font-bold tracking-wider uppercase">
            <span className="inline-flex items-center gap-1" style={{ color: c }}>
              <Swords className="size-3" aria-hidden="true" />
              <span className="tabular-nums">{yearText(data.year)}</span>
            </span>
            {data.series && <span className="rounded-full border border-accent/40 bg-accent/8 px-1.5 text-[10px] text-accent normal-case">{data.series.n} of {data.series.of}</span>}
            {data.place && <span className="truncate font-semibold text-muted normal-case">{data.place}</span>}
          </p>
          <p className="truncate text-[15px] leading-tight font-bold tracking-tight">{data.name}</p>
          <p className="truncate text-[12px] font-semibold text-muted">
            {a && b ? `${a.label} vs ${b.label} · ` : ""}
            {result}
          </p>
        </>
      )}
    </div>
  );
}

const nodeTypes = { war: War, spine: Spine, rule: YearRule, vrule: YearRuleAcross };

export function WarsFlow({ cards, maps, periods }: { cards: WarCardData[]; maps: WarMaps; periods: Period[] }) {
  return (
    <ReactFlowProvider>
      <Inner cards={cards} maps={maps} periods={periods} />
    </ReactFlowProvider>
  );
}

function Inner({ cards, maps, periods }: { cards: WarCardData[]; maps: WarMaps; periods: Period[] }) {
  const flow = useReactFlow<CanvasNode>();
  const search = useSearchParams();
  const who = search.get("who");
  const [famousOnly, setFamousOnly] = useState(search.get("all") !== "1");
  const [across, setAcross] = useState(search.get("across") === "1");
  const map = across ? (famousOnly ? maps.acrossTop : maps.across) : famousOnly ? maps.downTop : maps.down;
  const cardById = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);
  // The wars of this view, each with its place on the canvas.
  const wars = useMemo<WarNodeData[]>(() => map.ids.flatMap((id) => (cardById.has(id) ? [{ ...cardById.get(id)!, ...map.pos[id] }] : [])), [map, cardById]);
  const menu = useDrawer();
  const menuOpen = menu.open;
  const hideMenu = menu.hide;
  const [searchOpen, setSearchOpen] = useState(false);
  const router = useRouter();
  const openSearch = useCallback(() => {
    hideMenu();
    setSearchOpen(true);
  }, [hideMenu]);
  const closeSearch = useCallback(() => setSearchOpen(false), []);
  useSearchShortcut(openSearch);
  const [chosen, setChosen] = useState<string | null>(null);
  // The war the pointer rests on, for the quick look at the top right.
  const [hover, setHover] = useState<string | null>(null);
  const [detail, setDetail] = useState<Detail>("full");
  const byId = useMemo(() => new Map(wars.map((w) => [w.id, w])), [wars]);
  // The timeline ends a little past its last war: no panning off into nothing.
  const extent = useMemo<[[number, number], [number, number]]>(() => (across ? [[-3000, -2400], [map.w + 3000, map.h + 2400]] : [[-2400, -2400], [map.w + 2400, map.h + 2400]]), [map, across]);
  const whoName = useMemo(() => (who ? cards.flatMap((w) => w.sides.flatMap((s) => s.people)).find((p) => p.id === who)?.name : undefined), [cards, who]);

  // A person's link dims the other wars; it does not move anything.
  const matches = useCallback((w: WarNodeData) => !who || w.sides.some((s) => s.people.some((p) => p.id === who)), [who]);
  const nodes = useMemo<CanvasNode[]>(() => {
    const out: CanvasNode[] = [];
    if (across) {
      for (const t of map.ticks) out.push({ id: `rule:${t.year}`, type: "vrule", position: { x: t.y, y: -200 }, data: { height: map.h + 400 }, selectable: false, focusable: false, draggable: false, zIndex: -5 } as YearRuleAcrossNode);
    } else {
      for (const t of map.ticks) out.push({ id: `rule:${t.year}`, type: "rule", position: { x: -60, y: t.y }, data: { label: t.label, width: map.w + 120, detail, labelled: false }, selectable: false, focusable: false, draggable: false, zIndex: -5 } as YearRuleNode);
      out.push({ id: "spine", type: "spine", position: { x: -24, y: 0 }, data: { height: map.h - 60 }, selectable: false, focusable: false, draggable: false, zIndex: -4 } as SpineNode);
    }
    for (const w of wars) out.push({ id: w.id, type: "war", position: { x: w.x, y: w.y }, width: w.w, height: w.h, data: { ...w, detail, dim: !matches(w) }, selected: w.id === chosen, draggable: false, connectable: false } as WarNode);
    return out;
  }, [map, wars, across, detail, matches, chosen]);

  // Where the view sits: years down, the timeline's left edge just right of
  // the rail (on a phone, zoomed so both columns fit); years across, the
  // first war at the left under the bar.
  const left = useCallback(() => (across ? 24 : window.matchMedia(SHEET).matches ? 12 : RAIL + 20), [across]);
  const homeZoom = useCallback(() => (across ? Math.min(1, ((window.innerHeight - NAV_H) - 200) / (map.h + 8)) : window.matchMedia(SHEET).matches ? Math.min(1, (window.innerWidth - 24) / (map.w + 8)) : 1), [map, across]);
  // Years across, the rows sit in the middle of the room between the bar and the rail.
  const top = useCallback(() => (across ? Math.max(100, 70 + ((window.innerHeight - NAV_H) - 64 - 70 - map.h * homeZoom()) / 2) : 90), [across, map, homeZoom]);
  const jump = useCallback(
    (id: string, zoom = homeZoom()) => {
      const w = byId.get(id);
      if (!w) return;
      setChosen(id);
      const dy = window.matchMedia(SHEET).matches && !across ? ((window.innerHeight - NAV_H) * 0.22) / zoom : 0;
      flow.setCenter(w.x + w.w / 2, w.y + w.h / 2 + dy, { zoom, duration: 600 });
    },
    [byId, flow, homeZoom, across],
  );
  // A period's first war, in whichever timeline is showing.
  const goTo = useCallback(
    (p: Period) => {
      const id = famousOnly ? (p.firstTop ?? p.first) : p.first;
      const w = byId.get(id) ?? wars.find((x) => x.chapter === p.id);
      if (!w) return;
      setChosen(null);
      const z = homeZoom();
      flow.setViewport(across ? { x: left() - w.x * z, y: top(), zoom: z } : { x: left(), y: top() - w.y * z, zoom: z }, { duration: 600 });
    },
    [byId, wars, flow, left, top, homeZoom, across, famousOnly],
  );
  const toTop = useCallback((duration = 500) => flow.setViewport({ x: left(), y: top(), zoom: homeZoom() }, { duration }), [flow, left, top, homeZoom]);

  // A link to /wars#<war> opens on that war; a person's link frames their wars.
  const skipFit = useRef(false);
  const onInit = useCallback(() => {
    const slug = window.location.hash.slice(1);
    const w = slug ? cards.find((x) => x.slug === decodeURIComponent(slug)) : undefined;
    setTimeout(() => {
      if (w) {
        if (famousOnly && !w.top) {
          skipFit.current = true;
          setFamousOnly(false);
          setTimeout(() => jump(w.id), 60);
        } else jump(w.id);
      } else if (who) {
        const mine = wars.filter((x) => x.sides.some((s) => s.people.some((p) => p.id === who)));
        if (mine.length) flow.fitView({ nodes: mine.map((x) => ({ id: x.id })), padding: 0.4, duration: 600, maxZoom: 1 });
      } else toTop(0);
    }, 60);
  }, [cards, wars, who, jump, flow, toTop, famousOnly]);
  useEffect(() => {
    const onHash = () => {
      const w = cards.find((x) => x.slug === decodeURIComponent(window.location.hash.slice(1)));
      if (!w) return;
      if (famousOnly && !w.top) {
        skipFit.current = true;
        setFamousOnly(false);
        setTimeout(() => jump(w.id), 60);
      } else jump(w.id);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [cards, famousOnly, jump]);
  // Switching the famous view or the direction re-lays the timeline out: back to the start.
  const firstFit = useRef(true);
  useEffect(() => {
    if (firstFit.current) {
      firstFit.current = false;
      return;
    }
    if (skipFit.current) {
      skipFit.current = false;
      return;
    }
    setChosen(null);
    setTimeout(() => toTop(500), 50);
  }, [famousOnly, across, toTop]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement | null)?.tagName === "INPUT") return;
      if (e.key === "Escape") {
        setChosen(null);
        hideMenu();
      }
      if (e.key === "f" || e.key === "F") toTop();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toTop, hideMenu]);
  // Years across: the wheel scrolls along the years, so a plain scroll moves sideways.
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = wrap.current;
    if (!el || !across) return;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      const vp = flow.getViewport();
      flow.setViewport({ ...vp, x: vp.x - (e.deltaY + e.deltaX) });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [across, flow]);
  const onMove = useCallback((_: unknown, vp: Viewport) => setDetail((d) => (vp.zoom < COMPACT_BELOW ? (d === "compact" ? d : "compact") : d === "full" ? d : "full")), []);
  const onNodeClick: NodeMouseHandler<CanvasNode> = useCallback((_, n) => (n.type === "war" ? setChosen(n.id) : setChosen(null)), []);
  // Double-click a war to zoom in on it.
  const onNodeDoubleClick: NodeMouseHandler<CanvasNode> = useCallback((_, n) => n.type === "war" && jump(n.id, 1.5), [jump]);
  const chosenWar = chosen ? byId.get(chosen) : undefined;
  const warPanel = useLinger(chosenWar);
  const shownCount = wars.filter(matches).length;
  // What the search finds here: every war, everyone who fought, every period.
  const findItems = useMemo<FindItem[]>(() => {
    const out: FindItem[] = cards.map((w) => ({ id: w.id, name: w.name, note: yearText(w.year), kind: "war" as const }));
    const seen = new Set<string>();
    for (const w of cards)
      for (const sd of w.sides)
        for (const f of sd.people) {
          if (seen.has(f.id)) continue;
          seen.add(f.id);
          out.push({ id: f.id, name: f.name, note: f.lived, kind: "person", href: `/?focus=${f.id}` });
        }
    for (const p of periods) out.push({ id: p.id, name: p.title, note: p.years, kind: "chapter" });
    return out;
  }, [cards, periods]);
  const pickFound = useCallback(
    (it: FindItem) => {
      if (it.kind === "war") {
        const w = cardById.get(it.id);
        if (w && famousOnly && !w.top) {
          setFamousOnly(false);
          setTimeout(() => jump(it.id), 80);
        } else jump(it.id);
      } else if (it.kind === "chapter") {
        const p = periods.find((x) => x.id === it.id);
        if (p) goTo(p);
      } else if (it.href) router.push(it.href);
    },
    [cardById, famousOnly, jump, periods, goTo, router],
  );
  const topCount = maps.downTop.ids.length;

  return (
    <>
    <Navbar current="wars" onMenu={() => menu.toggle()} menuOpen={menuOpen} onSearch={openSearch} />
    <div ref={wrap} className="fixed inset-x-0 bottom-0 bg-bg" style={{ top: NAV_H }}>
      <ReactFlow
        proOptions={{ hideAttribution: true }}
        nodes={nodes}
        edges={[]}
        nodeTypes={nodeTypes}
        defaultViewport={{ x: RAIL + 20, y: 90, zoom: 1 }}
        minZoom={0.15}
        maxZoom={2}
        translateExtent={extent}
        onMove={onMove}
        onInit={onInit}
        onNodeClick={onNodeClick}
        onNodeDoubleClick={onNodeDoubleClick}
        onNodeMouseEnter={(_, n) => n.type === "war" && window.matchMedia("(hover: hover) and (pointer: fine)").matches && setHover(n.id)}
        onNodeMouseLeave={() => setHover(null)}
        onPaneClick={() => setChosen(null)}
        panOnScroll={!across}
        panOnScrollMode={PanOnScrollMode.Vertical}
        zoomOnScroll={false}
        zoomOnPinch
        nodesDraggable={false}
        onlyRenderVisibleElements
        nodesConnectable={false}
        elementsSelectable
        edgesFocusable={false}
        zoomOnDoubleClick={false}
        selectionOnDrag={false}
        className={`tree-flow ${across ? "across" : ""}`}
      >
        <Background variant={BackgroundVariant.Dots} gap={22} size={1.6} />
        <YearRail ticks={map.ticks} ages={map.ages} across={across} />
        <Controls showInteractive={false} position="bottom-right" />
        {/* The key, bottom left, clear of the year rail (and above it when the years run across). */}
        <FlowPanel position="bottom-left" className={`!m-3 max-md:hidden ${across ? "!mb-[76px]" : "md:!ml-[104px]"}`}>
          <div className="rounded-xl border border-border bg-card/92 px-3 py-2 shadow-[0_6px_20px_-10px_rgb(0_0_0/0.35)] backdrop-blur-md">
            <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted" aria-label="Key">
              <li className="inline-flex items-center gap-1.5"><span className="inline-block rounded-full border border-accent/40 bg-accent/8 px-1.5 text-[10px] font-bold text-accent">2 of 3</span> part of a series</li>
            </ul>
            </div>
        </FlowPanel>
        <FlowPanel position="top-left" className={`!m-3 flex flex-col items-start gap-2 ${across ? "" : "md:!ml-[104px]"}`}>
          {who && (
            <Link href="/wars" className="inline-flex items-center gap-1.5 rounded-full border border-accent/40 bg-card px-2.5 py-1 text-[12px] font-semibold text-accent shadow-sm hover:bg-accent/10">
              Wars of {whoName ?? "one person"}
              <X className="size-3.5" aria-hidden="true" />
              <span className="sr-only">Show every war</span>
            </Link>
          )}
        </FlowPanel>
        {/* The quick look at whichever war the pointer rests on: top right,
            one fixed size, in ink; it steps left of an open details panel. */}
        {hover && hover !== chosen && !menuOpen && byId.get(hover) && (
          <FlowPanel position={chosenWar ? "bottom-right" : "top-right"} className={`!m-3 max-md:hidden ${chosenWar ? "md:!mr-[32rem]" : ""}`}>
            <WarPeek war={byId.get(hover)!} />
          </FlowPanel>
        )}
      </ReactFlow>
      {menuOpen && (
        <>
        <button type="button" aria-label="Close the menu" onClick={() => hideMenu()} className={`${menu.closing ? "scrim-out" : "scrim-in"} absolute inset-0 z-[15] !cursor-default bg-fg/25`} />
        <aside aria-label="Guide" className={`${menu.closing ? "drawer-out" : "drawer-in"} absolute inset-y-0 left-0 z-20 flex w-[min(21rem,calc(100vw-48px))] flex-col overflow-x-hidden overflow-y-auto border-r border-border bg-card p-4 shadow-[12px_0_40px_-20px_rgb(0_0_0/0.45)]`}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs text-muted">Vanshavali · the history of India</p>
              <h1 className="mt-0.5 flex items-center gap-2 text-lg font-semibold tracking-tight">
                <Swords className="size-5 text-bad" aria-hidden="true" />
                Who fought whom
              </h1>
            </div>
            <button type="button" onClick={() => hideMenu()} aria-label="Close" className="-mt-1 -mr-2 grid size-9 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-fg/8 hover:text-fg">
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>
          <p className="mt-1 text-[13px] text-muted">{across ? "Every war along the years, oldest at the left. Scroll to move through time. Click a war to read it." : "Every war down the years, oldest at the top. Scroll to move through time. Click a war to read it."}</p>
          <FamousToggle on={famousOnly} onChange={setFamousOnly} note={`${topCount} wars to remember`} />
          <DirectionButton across={across} onChange={setAcross} />
          <p className="mt-2 text-[12px] text-muted tabular-nums" role="status">
            {shownCount === wars.length ? `${wars.length} wars` : `${shownCount} of ${wars.length} wars`}
          </p>
        </aside>
        </>
      )}
      <SearchModal
        open={searchOpen}
        onClose={closeSearch}
        items={findItems}
        chapters={periods.filter((p) => !famousOnly || p.firstTop).map((p) => ({ id: p.id, title: p.title, years: p.years, order: p.order }))}
        onPick={pickFound}
        onChapter={(id) => {
          const p = periods.find((x) => x.id === id);
          if (p) goTo(p);
        }}
        placeholder="Find a war, a person or a period"
      />
      {warPanel.value && (
        <aside aria-label="Details" onAnimationEnd={() => warPanel.closing && warPanel.done()} className={`${warPanel.closing ? "side-out" : "side-in"} absolute inset-x-0 bottom-0 z-10 max-h-[70dvh] overflow-y-auto rounded-t-2xl border border-border bg-card px-5 pt-3 pb-6 shadow-[0_16px_48px_-20px_rgb(0_0_0/0.5)] md:inset-x-auto md:top-3 md:right-3 md:bottom-3 md:w-[30rem] md:max-h-none md:rounded-2xl md:px-6`}>
          <div className="-mr-2 flex justify-end">
            <button type="button" onClick={() => setChosen(null)} aria-label="Close" className="grid size-9 place-items-center rounded-full text-muted transition-colors hover:bg-fg/8 hover:text-fg">
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>
          <WarStory war={warPanel.value} year={warPanel.value.year} treeHref={treeHref} age={{ key: warPanel.value.age, label: ageOf(warPanel.value.year).label }} />
        </aside>
      )}
    </div>
    </>
  );
}
