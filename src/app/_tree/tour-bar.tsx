"use client";

import { BookOpen, ChevronLeft, ChevronRight, Footprints, GraduationCap, RotateCcw, Swords, X } from "lucide-react";
import Link from "next/link";
import { Portrait } from "@/components/portrait";
import { Tip } from "@/components/tooltip";
import { chapterTone } from "@/lib/tree/tones";
import type { TourStep } from "@/lib/tree/tour";

// The tour bar along the bottom of the canvas: where we are, one stop's
// story, and Back and Next. The canvas itself flies to each stop.
export function TourBar({
  title,
  order,
  steps,
  i,
  short,
  onStep,
  onShort,
  onClose,
  next,
  onNext,
  quizHref,
}: {
  title: string;
  order: number;
  steps: TourStep[];
  i: number;
  short: boolean;
  onStep: (i: number) => void;
  onShort: (short: boolean) => void;
  onClose: () => void;
  next?: { id: string; title: string };
  onNext: (chapterId: string) => void;
  quizHref: string;
}) {
  const tone = chapterTone(order);
  const n = steps.length;
  const step = i < n ? steps[i] : undefined;
  const people = steps.filter((s) => s.kind === "person");
  return (
    <section aria-label="Tour" className="panel-in absolute bottom-4 left-1/2 z-20 w-[min(46rem,calc(100vw-2rem))] -translate-x-1/2 rounded-2xl border border-border bg-card/95 shadow-[0_16px_48px_-20px_rgb(0_0_0/0.5)] backdrop-blur-md">
      <header className="flex items-center gap-2 px-4 pt-2.5 text-[11px] font-bold tracking-wider uppercase">
        <Footprints className="size-3.5 shrink-0" style={{ color: tone.ink }} aria-hidden="true" />
        <span className="min-w-0 truncate" style={{ color: tone.ink }}>
          Tour · {title}
        </span>
        <span className="ml-auto shrink-0 text-muted tabular-nums">
          {Math.min(i + 1, n)} of {n}
        </span>
        <Tip content={short ? "Walk every ruler and war" : "Only the ones to remember"}>
          <button type="button" onClick={() => onShort(!short)} aria-pressed={!short} className="shrink-0 rounded-md border border-border px-2 py-0.5 text-[10.5px] text-muted transition-colors hover:text-fg">
            {short ? "Short tour" : "Full tour"}
          </button>
        </Tip>
        <button type="button" onClick={onClose} aria-label="End the tour" className="-mr-2 grid size-7 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-fg/8 hover:text-fg">
          <X className="size-4" aria-hidden="true" />
        </button>
      </header>
      <div className="mx-4 mt-2 h-1 overflow-hidden rounded-full bg-fg/10" aria-hidden="true">
        <div className="h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${(Math.min(i + 1, n) / n) * 100}%` }} />
      </div>
      <div className="flex items-center gap-3 p-3">
        <button type="button" onClick={() => onStep(Math.max(0, i - 1))} disabled={i === 0} aria-label="Back" className="grid size-11 shrink-0 place-items-center rounded-full border border-border text-fg transition-colors hover:bg-fg/8 disabled:opacity-30 disabled:hover:bg-transparent">
          <ChevronLeft className="size-5" aria-hidden="true" />
        </button>
        {step ? (
          <>
            <Face step={step} ink={tone.ink} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[11px] font-bold tracking-wider uppercase" style={{ color: tone.ink }}>
                {step.kicker}
              </p>
              <h2 className="truncate text-[17px] leading-tight font-bold tracking-tight">{step.title}</h2>
              <p className="mt-0.5 line-clamp-3 text-[13px] leading-snug text-fg/80">
                {step.text}
                {step.href && (
                  <>
                    {" "}
                    <Link href={step.href} className="font-semibold text-accent hover:underline underline-offset-4">
                      Read more
                    </Link>
                  </>
                )}
              </p>
            </div>
            <button type="button" onClick={() => onStep(i + 1)} className="inline-flex h-11 shrink-0 items-center gap-1 rounded-full bg-fg pr-3 pl-4 text-[14px] font-semibold text-bg transition-opacity hover:opacity-90">
              {i === n - 1 ? "Finish" : "Next"}
              <ChevronRight className="size-5" aria-hidden="true" />
            </button>
          </>
        ) : (
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold tracking-wider uppercase" style={{ color: tone.ink }}>
              The end
            </p>
            <h2 className="text-[17px] leading-tight font-bold tracking-tight">That was {title}</h2>
            <p className="mt-0.5 text-[13px] leading-snug text-fg/80">
              {n - 1} stops{people.length > 1 ? `, from ${people[0].title} to ${people[people.length - 1].title}` : ""}.
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Link href={quizHref} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-fg px-3.5 text-[13px] font-semibold text-bg transition-opacity hover:opacity-90">
                <GraduationCap className="size-4" aria-hidden="true" />
                Quiz on this chapter
              </Link>
              {next && (
                <button type="button" onClick={() => onNext(next.id)} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border px-3.5 text-[13px] font-semibold transition-colors hover:bg-fg/6">
                  Next tour: <span className="max-w-[14rem] truncate">{next.title}</span>
                  <ChevronRight className="size-4" aria-hidden="true" />
                </button>
              )}
              <button type="button" onClick={() => onStep(0)} className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold text-muted transition-colors hover:text-fg">
                <RotateCcw className="size-4" aria-hidden="true" />
                Start again
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

// The picture for a stop: the person's face, crossed swords for a war, a book for the chapter.
export function Face({ step, ink, size = 56 }: { step: TourStep; ink: string; size?: number }) {
  if (step.kind === "war") {
    return (
      <span className="grid shrink-0 place-items-center rounded-full bg-bad/10 text-bad" style={{ width: size, height: size }}>
        <Swords style={{ width: size * 0.45, height: size * 0.45 }} aria-hidden="true" />
      </span>
    );
  }
  if (step.kind === "chapter" || (!step.portrait && step.kind === "event")) {
    return (
      <span className="grid shrink-0 place-items-center rounded-full bg-fg/6" style={{ width: size, height: size, color: ink }}>
        <BookOpen style={{ width: size * 0.45, height: size * 0.45 }} aria-hidden="true" />
      </span>
    );
  }
  return <Portrait src={step.portrait} name={step.title} role="emperor" size={size} />;
}
