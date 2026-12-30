"use client";

import { ChevronLeft, ChevronRight, Footprints, GraduationCap, RotateCcw, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Face } from "@/app/_tree/tour-bar";
import { chapterTone } from "@/lib/tree/tones";
import { buildTour, chapterSlug, nextChapter } from "@/lib/tree/tour";
import type { CanvasWorld } from "@/lib/tree/world";

// The tour on a phone: one stop fills the screen, Back and Next below, a
// swipe does the same. The same stops as the canvas tour.
export function PhoneTour({ world, chapter, short, onShort, onChapter, onClose }: { world: CanvasWorld; chapter: string; short: boolean; onShort: (short: boolean) => void; onChapter: (id: string) => void; onClose: () => void }) {
  const c = world.chapters.find((x) => x.id === chapter);
  const steps = useMemo(() => buildTour(world, chapter, short), [world, chapter, short]);
  const [i, setI] = useState(0);
  const at = Math.min(i, steps.length);
  const step = at < steps.length ? steps[at] : undefined;
  const after = nextChapter(world, chapter);
  const people = steps.filter((s) => s.kind === "person");
  // A swipe left goes on, right goes back.
  const touch = useRef<number | null>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") setI((x) => Math.min(x + 1, steps.length));
      if (e.key === "ArrowLeft") setI((x) => Math.max(0, x - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [steps.length, onClose]);
  if (!c) return null;
  const tone = chapterTone(c.order);
  const n = steps.length;
  return (
    <div
      role="dialog"
      aria-label={`Tour of ${c.title}`}
      className="panel-in fixed inset-0 z-50 flex flex-col"
      style={{ background: tone.wash }}
      onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touch.current === null) return;
        const d = e.changedTouches[0].clientX - touch.current;
        touch.current = null;
        if (d < -60) setI((x) => Math.min(x + 1, n));
        if (d > 60) setI((x) => Math.max(0, x - 1));
      }}
    >
      <header className="flex items-center gap-2 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] text-[11px] font-bold tracking-wider uppercase">
        <Footprints className="size-3.5 shrink-0" style={{ color: tone.ink }} aria-hidden="true" />
        <span className="min-w-0 truncate" style={{ color: tone.ink }}>
          Tour · {c.title}
        </span>
        <span className="ml-auto shrink-0 text-muted tabular-nums">
          {Math.min(at + 1, n)} of {n}
        </span>
        <button type="button" onClick={() => onShort(!short)} aria-pressed={!short} className="shrink-0 rounded-md border px-2 py-0.5 text-[10.5px] text-muted" style={{ borderColor: tone.line }}>
          {short ? "Short tour" : "Full tour"}
        </button>
        <button type="button" onClick={onClose} aria-label="End the tour" className="-mr-2 grid size-8 shrink-0 place-items-center rounded-full text-muted">
          <X className="size-4" aria-hidden="true" />
        </button>
      </header>
      <div className="mx-4 mt-2 h-1 overflow-hidden rounded-full bg-fg/10" aria-hidden="true">
        <div className="h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${(Math.min(at + 1, n) / n) * 100}%` }} />
      </div>
      <div className="flex min-h-0 flex-1 flex-col justify-center px-5 py-4">
        {step ? (
          <article key={step.key} className="card-in rounded-3xl border bg-card p-5 shadow-[0_16px_48px_-20px_rgb(0_0_0/0.4)]" style={{ borderColor: tone.line }}>
            <Face step={step} ink={tone.ink} size={96} />
            <p className="mt-4 text-[11px] font-bold tracking-wider uppercase" style={{ color: tone.ink }}>
              {step.kicker}
            </p>
            <h2 className="mt-1 text-[26px] leading-tight font-bold tracking-tight text-balance">{step.title}</h2>
            <p className="mt-3 text-[15px] leading-relaxed text-fg/85">{step.text}</p>
            {step.href && (
              <Link href={step.href} className="mt-3 inline-flex items-center gap-1 text-[14px] font-semibold text-accent">
                Read more
                <ChevronRight className="size-4" aria-hidden="true" />
              </Link>
            )}
          </article>
        ) : (
          <article className="card-in rounded-3xl border bg-card p-5 shadow-[0_16px_48px_-20px_rgb(0_0_0/0.4)]" style={{ borderColor: tone.line }}>
            <p className="text-[11px] font-bold tracking-wider uppercase" style={{ color: tone.ink }}>
              The end
            </p>
            <h2 className="mt-1 text-[26px] leading-tight font-bold tracking-tight text-balance">That was {c.title}</h2>
            <p className="mt-3 text-[15px] leading-relaxed text-fg/85">
              {n - 1} stops{people.length > 1 ? `, from ${people[0].title} to ${people[people.length - 1].title}` : ""}.
            </p>
            <div className="mt-4 grid gap-2">
              <Link href={`/quiz/?chapter=${chapterSlug(chapter)}`} className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full bg-fg px-4 text-[14px] font-semibold text-bg">
                <GraduationCap className="size-4" aria-hidden="true" />
                Quiz on this chapter
              </Link>
              {after && (
                <button type="button" onClick={() => { setI(0); onChapter(after.id); }} className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full border border-border px-4 text-[14px] font-semibold">
                  Next tour: <span className="max-w-[12rem] truncate">{after.title}</span>
                  <ChevronRight className="size-4" aria-hidden="true" />
                </button>
              )}
              <button type="button" onClick={() => setI(0)} className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full px-4 text-[14px] font-semibold text-muted">
                <RotateCcw className="size-4" aria-hidden="true" />
                Start again
              </button>
            </div>
          </article>
        )}
      </div>
      <footer className="flex items-center gap-3 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <button type="button" onClick={() => setI((x) => Math.max(0, x - 1))} disabled={at === 0} aria-label="Back" className="grid size-12 shrink-0 place-items-center rounded-full border border-border bg-card disabled:opacity-30">
          <ChevronLeft className="size-5" aria-hidden="true" />
        </button>
        <p className="min-w-0 flex-1 truncate text-center text-[12px] text-muted">{step ? (at + 1 < n ? `Next: ${steps[at + 1].title}` : "Last stop") : ""}</p>
        {step ? (
          <button type="button" onClick={() => setI((x) => Math.min(x + 1, n))} className="inline-flex h-12 shrink-0 items-center gap-1 rounded-full bg-fg pr-4 pl-5 text-[15px] font-semibold text-bg">
            {at === n - 1 ? "Finish" : "Next"}
            <ChevronRight className="size-5" aria-hidden="true" />
          </button>
        ) : (
          <button type="button" onClick={onClose} className="inline-flex h-12 shrink-0 items-center gap-1 rounded-full bg-fg px-5 text-[15px] font-semibold text-bg">
            Done
          </button>
        )}
      </footer>
    </div>
  );
}
