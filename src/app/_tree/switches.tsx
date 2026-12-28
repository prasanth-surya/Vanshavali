"use client";

import { ArrowDownUp, ArrowLeftRight, GitFork, Minus, Sparkles, Swords, Users } from "lucide-react";
import Link from "next/link";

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
export function Switch({ compact, current = "wars" }: { compact?: boolean; current?: "people" | "wars" }) {
  const base = "inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 font-semibold transition-colors";
  const on = "bg-fg text-bg shadow-sm";
  const off = "text-muted hover:text-fg";
  return (
    <nav className={`${compact ? "h-8 text-[12px]" : "mt-3 h-10 text-[13px]"} flex rounded-xl border border-border bg-bg p-0.5`} aria-label="View">
      <Link href="/" className={`${base} ${current === "people" ? on : off}`} aria-current={current === "people" ? "page" : undefined}>
        <Users className="size-3.5" aria-hidden="true" />
        People
      </Link>
      <Link href="/wars" className={`${base} ${current === "wars" ? on : off}`} aria-current={current === "wars" ? "page" : undefined}>
        <Swords className="size-3.5" aria-hidden="true" />
        Wars
      </Link>
    </nav>
  );
}

// One line per family (a parent's children hang off one bar) or one line per child.
export function LinesButton({ one, onChange }: { one: boolean; onChange: (one: boolean) => void }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!one)}
      aria-pressed={one}
      title={one ? "Draw a line to each child" : "Join a family's lines into one"}
      className={`mt-2 inline-flex h-10 w-full items-center gap-1.5 rounded-xl border px-3 text-[13px] font-semibold transition-colors ${one ? "border-accent/50 bg-accent/10" : "border-border bg-bg text-muted hover:text-fg"}`}
    >
      {one ? <Minus className="size-3.5 shrink-0" aria-hidden="true" /> : <GitFork className="size-3.5 shrink-0" aria-hidden="true" />}
      <span>{one ? "One line per family" : "A line per child"}</span>
    </button>
  );
}

// Years down the page, or across it (the wars timeline).
export function DirectionButton({ across, onChange }: { across: boolean; onChange: (across: boolean) => void }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!across)}
      aria-pressed={across}
      title={across ? "Run the years down the page" : "Run the years across the page"}
      className={`mt-2 inline-flex h-10 w-full items-center gap-1.5 rounded-xl border px-3 text-[13px] font-semibold transition-colors ${across ? "border-accent/50 bg-accent/10" : "border-border bg-bg text-muted hover:text-fg"}`}
    >
      {across ? <ArrowLeftRight className="size-3.5" aria-hidden="true" /> : <ArrowDownUp className="size-3.5" aria-hidden="true" />}
      <span>{across ? "Years across" : "Years down"}</span>
    </button>
  );
}
