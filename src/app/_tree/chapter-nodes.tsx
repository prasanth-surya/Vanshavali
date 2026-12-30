"use client";

import { Handle, Position, useViewport, type Node, type NodeProps } from "@xyflow/react";
import { BookOpen, Flag, Footprints, Hourglass, Landmark, Pickaxe, Scroll, Skull, Swords } from "lucide-react";
import Image from "next/image";
import type { EventCard as EventCardData } from "@/lib/tree/world";
import { chapterTone } from "@/lib/tree/tones";
import { asset } from "@/lib/base";
import { useContext } from "react";
import type { Detail } from "./nodes";
import { TourContext } from "./quiet";

// The chapter box: a period or a house. Zoomed out it is the only thing
// drawn, as a cover with the title, the years, one line and a few faces;
// closer in it fades to a frame with a heading, and the cards inside take over.
export type ChapterBoxNode = Node<{ title: string; years: string; hook: string; portraits: string[]; width: number; height: number; detail: Detail; shape: "tree" | "timeline"; order: number; years_?: { y: number; label: string }[] }, "chapter">;
export type RowLabelNode = Node<{ text: string; note?: string }, "label">;
// A year rule across the whole canvas: the line everyone alive that year sits on.
export type YearRuleNode = Node<{ label: string; width: number; detail: Detail; labelled?: boolean; accent?: boolean }, "rule">;
// A year rule when the years run across: a dashed line down the canvas.
export type YearRuleAcrossNode = Node<{ height: number }, "vrule">;
export function YearRuleAcross({ data }: NodeProps<YearRuleAcrossNode>) {
  return <div className="pointer-events-none w-0 border-l-[3px] border-dashed border-fg/20" style={{ height: data.height }} />;
}
export type EventCardNode = Node<EventCardData & { detail: Detail }, "event">;

export function ChapterBox({ id, data }: NodeProps<ChapterBoxNode>) {
  const world = data.detail === "world";
  const startTour = useContext(TourContext);
  // Type scales with the box so the cover reads at any zoom.
  const unit = Math.max(24, Math.min(data.width / 30, data.height / 11));
  const tone = chapterTone(data.order);
  return (
    <div
      className={`relative h-full w-full rounded-[48px] border-[3px] transition-colors duration-300 ${world ? "shadow-[0_24px_60px_-30px_rgb(0_0_0/0.45)]" : "shadow-[0_18px_50px_-28px_rgb(0_0_0/0.45)]"}`}
      style={{ width: data.width, height: data.height, background: tone.wash, borderColor: tone.line }}
    >
      {world ? (
        <div className="flex h-full w-full flex-col items-center justify-center gap-[0.6em] px-[8%] text-center" style={{ fontSize: unit }}>
          <p className="text-[0.8em] font-bold tracking-[0.2em] uppercase" style={{ color: tone.ink }}>{data.years}</p>
          <h2 className="text-[2.2em] leading-[1.05] font-bold tracking-tight text-balance" style={{ color: tone.ink }}>{data.title}</h2>
          <p className="max-w-[28em] text-[1em] leading-snug text-fg/80">{data.hook}</p>
          {data.portraits.length > 0 && (
            <div className="mt-[0.4em] flex gap-[0.5em]">
              {data.portraits.map((src) => (
                <span key={src} className="overflow-hidden rounded-full border-[0.12em] border-card bg-fg/8 shadow-[0_0.3em_1em_-0.4em_rgb(0_0_0/0.5)]" style={{ width: "3.2em", height: "3.2em" }}>
                  <Image src={asset(src)} alt="" width={160} height={160} unoptimized className="size-full object-cover object-top" />
                </span>
              ))}
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="absolute top-0 right-0 left-0 flex items-center gap-5 px-14 pt-8">
            <h2 className="text-[44px] leading-none font-bold tracking-tight" style={{ color: tone.ink }}>{data.title}</h2>
            <p className="text-[26px] font-bold tracking-wider uppercase" style={{ color: tone.ink, opacity: 0.8 }}>{data.years}</p>
            {/* The walk through this chapter, stop by stop. */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                startTour(id);
              }}
              className="nodrag nopan ml-auto inline-flex shrink-0 items-center gap-3 rounded-full border-[3px] bg-card/60 px-7 py-2.5 text-[26px] leading-none font-bold transition-colors hover:bg-card"
              style={{ borderColor: tone.line, color: tone.ink }}
            >
              <Footprints className="size-[26px]" aria-hidden="true" />
              Take the tour
            </button>
          </div>
          {/* The years of the rules crossing this box, at its left edge. */}
          {(data.years_ ?? []).map((t) => (
            <span key={t.label} className="absolute left-3 -translate-y-1/2 rounded px-1.5 text-[18px] leading-tight font-bold tabular-nums" style={{ top: t.y, color: tone.ink, opacity: 0.75 }}>
              {t.label}
            </span>
          ))}
        </>
      )}
    </div>
  );
}

export function YearRule({ data }: NodeProps<YearRuleNode>) {
  const world = data.detail === "world";
  const { zoom } = useViewport();
  // The chosen year's line keeps the same thickness on screen at any zoom.
  if (data.accent) {
    const px = Math.max(3, 3 / zoom);
    const font = Math.max(22, 15 / zoom);
    return (
      <div className="pointer-events-none flex items-center" style={{ width: data.width }}>
        <span className="shrink-0 rounded-md bg-accent px-2 font-bold tabular-nums text-bg" style={{ fontSize: font, lineHeight: 1.1, borderRadius: font * 0.25, padding: `0 ${font * 0.3}px` }}>{data.label}</span>
        <span className="flex-1 bg-accent" style={{ height: px }} />
      </div>
    );
  }
  return (
    <div className="pointer-events-none flex items-start gap-4" style={{ width: data.width }}>
      {data.labelled !== false && <span className={`shrink-0 -translate-y-1/2 rounded-md bg-card/90 px-2 font-bold tabular-nums text-accent ${world ? "text-[56px] leading-none" : "text-[22px] leading-none"}`}>{data.label}</span>}
      <span className={`mt-0 h-0 flex-1 border-t border-dashed ${world ? "border-t-[6px] border-accent/40" : "border-t-[3px] border-fg/20"}`} />
    </div>
  );
}

// A small heading at the left of a row of rulers or a lane of events.
export function RowLabel({ data }: NodeProps<RowLabelNode>) {
  return (
    <div className="w-[196px] pt-2">
      <p className="text-[13px] font-bold tracking-[0.12em] text-muted uppercase">{data.text}</p>
      {data.note && <p className="mt-1 text-[12px] leading-snug text-muted italic">{data.note}</p>}
    </div>
  );
}

const kindIcon: Record<EventCardData["kind"], typeof Swords> = { battle: Swords, siege: Swords, treaty: Scroll, founding: Landmark, death: Skull, building: Landmark, phase: Hourglass, find: Pickaxe, artefact: BookOpen, other: Flag };
const kindWord: Record<EventCardData["kind"], string> = { battle: "Battle", siege: "Siege", treaty: "Treaty", founding: "New city", death: "Death", building: "Built", phase: "Period", find: "Found", artefact: "Object", other: "Event" };
const hide = "!h-px !w-px !min-h-0 !min-w-0 !border-0 !opacity-0";

// An event on a lane: what, when, one line, and a picture when there is one.
export function EventCard({ data, selected }: NodeProps<EventCardNode>) {
  const Icon = kindIcon[data.kind];
  const compact = data.detail === "compact";
  const war = data.kind === "battle" || data.kind === "siege";
  return (
    <div
      className={`card-in relative flex h-full items-center gap-3.5 rounded-2xl border px-4 py-2.5 shadow-[0_1px_2px_rgb(0_0_0/0.05),0_10px_24px_-18px_rgb(0_0_0/0.35)] transition-[box-shadow,transform] duration-200 hover:-translate-y-px ${war ? "border-bad/30 bg-card" : "border-person-line bg-person-bg"} ${selected ? "!border-accent ring-3 ring-accent/30" : ""}`}
      style={{ width: data.w, height: data.h }}
    >
      <Handle type="target" position={Position.Left} id="l" className={hide} />
      <span className={`grid size-14 shrink-0 place-items-center overflow-hidden rounded-xl ${war ? "bg-bad/10 text-bad" : "bg-person-line text-person-ink"}`}>
        {data.image ? <Image src={asset(data.image)} alt="" width={56} height={56} unoptimized className="size-full object-cover" /> : <Icon className="size-6" aria-hidden="true" />}
      </span>
      <span className="min-w-0 flex-1">
        {compact ? (
          <span className="block text-[20px] leading-tight font-bold">{data.name}</span>
        ) : (
          <>
            <span className={`flex items-center gap-1.5 text-[11px] font-bold tracking-[0.08em] uppercase ${war ? "text-bad" : "text-person-ink"}`}>
              <Icon className="size-3.5" aria-hidden="true" />
              {kindWord[data.kind]}
            </span>
            <span className="block truncate text-[15px] leading-tight font-bold tracking-tight">{data.name}</span>
            <span className="block text-[13px] font-semibold text-person-soft tabular-nums">{data.when}</span>
          </>
        )}
      </span>
      <Handle type="source" position={Position.Right} id="r" className={hide} />
    </div>
  );
}
