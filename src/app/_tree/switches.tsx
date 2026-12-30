"use client";

import { ArrowDownUp, ArrowLeftRight, CalendarDays, ChevronLeft, ChevronRight, GitFork, GraduationCap, MapPin, Minus, Sparkles, Swords, Users, X } from "lucide-react";
import Link from "next/link";
import { Tip } from "@/components/tooltip";

// The Famous-only toggle: the short version of the story, the people and
// wars to remember; off, everyone and everything.
export function FamousToggle({ on, onChange, note }: { on: boolean; onChange: (on: boolean) => void; note?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className={`mt-2 flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left text-[13px] transition-colors ${on ? "border-accent/50 bg-accent/10" : "border-border bg-bg"}`}
    >
      <span className="flex min-w-0 items-center gap-1.5">
        <Sparkles className={`size-3.5 shrink-0 ${on ? "text-accent" : "text-muted"}`} aria-hidden="true" />
        <span className="min-w-0">
          <span className="block truncate font-semibold">Famous only</span>
          {note && <span className="block truncate text-[11px] text-muted">{on ? note : "Everyone is shown"}</span>}
        </span>
      </span>
      <span className={`relative inline-block h-5 w-9 shrink-0 rounded-full transition-colors ${on ? "bg-accent" : "bg-fg/20"}`} aria-hidden="true">
        <span className={`absolute top-0.5 size-4 rounded-full bg-card shadow transition-[left] ${on ? "left-[18px]" : "left-0.5"}`} />
      </span>
    </button>
  );
}

// The People | Wars switch: the two views of the same story.
export type View = "people" | "wars" | "compare" | "quiz" | "map" | "states";
export function Switch({ compact, current = "wars" }: { compact?: boolean; current?: View }) {
  const base = "inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-1.5 font-semibold transition-colors sm:px-2";
  const on = "bg-fg text-bg shadow-sm";
  const off = "text-muted hover:text-fg";
  const tab = (view: View, href: string, Icon: typeof Users, text: string) => (
    <Link key={view} href={href} className={`${base} ${current === view ? on : off}`} aria-current={current === view ? "page" : undefined}>
      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      {/* In a narrow row (the drawer, a phone) only the current tab keeps its word; the rest show their icon. */}
      <span className={compact || current === view ? "" : "@max-[26rem]:sr-only"}>{text}</span>
    </Link>
  );
  // The compact bar on the canvases holds the two big views; the drawers and pages hold all four.
  return (
    <nav className={`${compact ? "h-8 text-[12px]" : "mt-3 h-10 text-[13px]"} @container flex rounded-xl border border-border bg-bg p-0.5`} aria-label="View">
      {tab("people", "/", Users, "People")}
      {tab("wars", "/wars", Swords, "Wars")}
      {!compact && tab("compare", "/compare", ArrowLeftRight, "Compare")}
      {!compact && tab("quiz", "/quiz", GraduationCap, "Quiz")}
      {!compact && tab("map", "/map", MapPin, "Map")}
    </nav>
  );
}

// One line per family (a parent's children hang off one bar) or one line per child.
export function LinesButton({ one, onChange }: { one: boolean; onChange: (one: boolean) => void }) {
  return (
    <Tip content={one ? "Draw a line to each child" : "Join a family's lines into one"} side="right">
      <button
        type="button"
        onClick={() => onChange(!one)}
        aria-pressed={one}
        className={`mt-2 inline-flex h-10 w-full items-center gap-1.5 rounded-xl border px-3 text-[13px] font-semibold transition-colors ${one ? "border-accent/50 bg-accent/10" : "border-border bg-bg text-muted hover:text-fg"}`}
      >
        {one ? <Minus className="size-3.5 shrink-0" aria-hidden="true" /> : <GitFork className="size-3.5 shrink-0" aria-hidden="true" />}
        <span>{one ? "One line per family" : "A line per child"}</span>
      </button>
    </Tip>
  );
}

// Years down the page, or across it (the wars timeline).
export function DirectionButton({ across, onChange }: { across: boolean; onChange: (across: boolean) => void }) {
  return (
    <Tip content={across ? "Run the years down the page" : "Run the years across the page"} side="right">
      <button
        type="button"
        onClick={() => onChange(!across)}
        aria-pressed={across}
        className={`mt-2 inline-flex h-10 w-full items-center gap-1.5 rounded-xl border px-3 text-[13px] font-semibold transition-colors ${across ? "border-accent/50 bg-accent/10" : "border-border bg-bg text-muted hover:text-fg"}`}
      >
        {across ? <ArrowLeftRight className="size-3.5" aria-hidden="true" /> : <ArrowDownUp className="size-3.5" aria-hidden="true" />}
        <span>{across ? "Years across" : "Years down"}</span>
      </button>
    </Tip>
  );
}

// One year at a time: everyone alive that year stays bright, the rest
// fade. A slider for the sweep, a box for the exact year, arrows for steps.
export function YearPicker({ year, range, note, onChange }: { year: number | null; range: [number, number]; note?: string; onChange: (year: number | null) => void }) {
  const text = (y: number) => (y < 0 ? `${-y} BCE` : `${y}`);
  const clamp = (y: number) => Math.max(range[0], Math.min(range[1], y));
  const step = (d: number) => onChange(clamp((year ?? 1526) + d));
  return (
    <div className={`mt-2 rounded-xl border px-3 py-2 transition-colors ${year === null ? "border-border bg-bg" : "border-accent/50 bg-accent/10"}`}>
      <div className="flex items-center gap-2">
        <CalendarDays className={`size-3.5 shrink-0 ${year === null ? "text-muted" : "text-accent"}`} aria-hidden="true" />
        <span className={`text-[13px] font-semibold ${year === null ? "text-muted" : ""}`}>This year</span>
        <span className="ml-auto inline-flex items-center gap-1">
          <button type="button" onClick={() => step(-10)} aria-label="Ten years earlier" className="grid size-7 place-items-center rounded-md text-muted hover:bg-fg/8 hover:text-fg">
            <ChevronLeft className="size-4" aria-hidden="true" />
          </button>
          <input
            type="number"
            inputMode="numeric"
            value={year ?? ""}
            placeholder="1526"
            min={range[0]}
            max={range[1]}
            onChange={(e) => onChange(e.target.value === "" ? null : clamp(Number(e.target.value)))}
            aria-label="Year (negative for BCE)"
            className="h-7 w-[72px] rounded-md border border-border bg-card px-1.5 text-center text-[13px] font-bold tabular-nums outline-none focus:border-accent"
          />
          <button type="button" onClick={() => step(10)} aria-label="Ten years later" className="grid size-7 place-items-center rounded-md text-muted hover:bg-fg/8 hover:text-fg">
            <ChevronRight className="size-4" aria-hidden="true" />
          </button>
          {year !== null && (
            <button type="button" onClick={() => onChange(null)} aria-label="Clear the year" className="grid size-7 place-items-center rounded-md text-muted hover:bg-fg/8 hover:text-fg">
              <X className="size-4" aria-hidden="true" />
            </button>
          )}
        </span>
      </div>
      <input type="range" min={range[0]} max={range[1]} step={1} value={year ?? range[1]} onChange={(e) => onChange(Number(e.target.value))} aria-label="Sweep through the years" className="mt-2 w-full accent-[var(--accent)]" />
      <p className="mt-0.5 flex justify-between text-[11px] text-muted tabular-nums">
        <span>{text(range[0])}</span>
        {year !== null && note && <span className="font-semibold text-fg">{note}</span>}
        <span>{text(range[1])}</span>
      </p>
    </div>
  );
}
