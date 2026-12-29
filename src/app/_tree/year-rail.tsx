"use client";

import { useViewport } from "@xyflow/react";
import type { AgeBand, Tick } from "@/lib/tree/timeline";

// The year rail: the years of the canvas pinned to one edge of the
// screen, so they stay in view however far the reader pans, with the ages
// as bands beside them. Down the left edge when years run down the page;
// along the bottom when they run across. It follows the viewport: each
// year sits exactly level with its dashed rule on the canvas.
export function YearRail({ ticks, ages, across = false, mark }: { ticks: Tick[]; ages: AgeBand[]; across?: boolean; mark?: { y: number; label: string } }) {
  const { x, y, zoom } = useViewport();
  const at = (c: number) => c * zoom + (across ? x : y);
  // Zoomed far out, rules too close together are skipped so the labels never pile up.
  const minGap = across ? 56 : 26;
  const shown: Tick[] = [];
  for (const t of ticks) if (!shown.length || at(t.y) - at(shown[shown.length - 1].y) >= minGap) shown.push(t);
  if (across)
    return (
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 z-[5] h-[64px] overflow-hidden border-t border-border/70 bg-bg/85 backdrop-blur-sm">
        {ages.map((a, i) => {
          const left = at(a.y0);
          const w = at(a.y1) - left;
          if (w < 8) return null;
          const c = "var(--accent)";
          return (
            <div key={a.label} className="absolute top-0 flex h-[22px] items-center justify-center overflow-hidden" style={{ left, width: w, background: `color-mix(in oklch, ${c} ${i % 2 ? 10 : 18}%, transparent)`, borderLeft: `2px solid color-mix(in oklch, ${c} 45%, transparent)` }}>
              {w > 140 && <span className="text-[10px] font-bold tracking-[0.14em] whitespace-nowrap uppercase" style={{ color: c }}>{a.label}</span>}
            </div>
          );
        })}
        {shown.map((t) => (
          <span key={t.year} className="absolute bottom-3 -translate-x-1/2 text-[11.5px] font-bold tabular-nums" style={{ left: at(t.y), color: "var(--accent)" }}>
            {t.label}
          </span>
        ))}
      </div>
    );
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 z-[5] w-[92px] overflow-hidden border-r border-border/70 bg-bg/85 backdrop-blur-sm max-md:hidden">
      {ages.map((a, i) => {
        const top = at(a.y0);
        const h = at(a.y1) - top;
        if (h < 8) return null;
        const c = "var(--accent)";
        return (
          <div key={a.label} className="absolute right-0 flex w-[22px] items-center justify-center overflow-hidden" style={{ top, height: h, background: `color-mix(in oklch, ${c} ${i % 2 ? 10 : 18}%, transparent)`, borderTop: `2px solid color-mix(in oklch, ${c} 45%, transparent)` }}>
            {h > 110 && <span className="rotate-180 text-[10px] font-bold tracking-[0.14em] whitespace-nowrap uppercase [writing-mode:vertical-rl]" style={{ color: c }}>{a.label}</span>}
          </div>
        );
      })}
      {shown.map((t) => (
        <span key={t.year} className="absolute left-2 -translate-y-1/2 text-[11.5px] font-bold tabular-nums" style={{ top: at(t.y), color: "var(--accent)" }}>
          {t.label}
        </span>
      ))}
      {/* The chosen year, as a solid chip level with its line on the canvas. */}
      {mark && (
        <span className="absolute left-1 -translate-y-1/2 rounded-md bg-accent px-1.5 py-0.5 text-[12px] font-bold text-bg tabular-nums shadow-sm" style={{ top: at(mark.y) }}>
          {mark.label}
        </span>
      )}
    </div>
  );
}
