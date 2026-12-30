"use client";

import { Check, Minus, Swords, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { FamousToggle } from "@/app/_tree/switches";
import { Navbar } from "@/components/navbar";
import { chapterTone } from "@/lib/tree/tones";
import type { WarCard, WarSide } from "@/lib/tree/wars";
import type { Period } from "@/app/wars/_wars/wars-flow";

// The phone view of the wars page: the wars down one list, period by
// period, each a card that opens the war's page. Same cards as the canvas.
export function WarsList({ cards, periods }: { cards: WarCard[]; periods: Period[] }) {
  const [topOnly, setTopOnly] = useState(true);
  const shown = useMemo(() => cards.filter((c) => !topOnly || c.top), [cards, topOnly]);
  const byPeriod = useMemo(() => {
    const m = new Map<string, WarCard[]>();
    for (const c of shown) m.set(c.chapter, [...(m.get(c.chapter) ?? []), c]);
    return m;
  }, [shown]);
  const top = cards.filter((c) => c.top).length;

  return (
    <>
    <Navbar current="wars" />
    <main className="mx-auto min-h-dvh w-full max-w-xl px-3 pt-3 pb-16">
      <header className="rounded-2xl border border-border bg-card p-3 shadow-[0_8px_24px_-12px_rgb(0_0_0/0.4)]">
        <p className="text-xs text-muted">Vanshavali · the history of India</p>
        <h1 className="mt-0.5 flex items-center gap-2 text-lg font-semibold tracking-tight">
          <Swords className="size-5 text-accent" aria-hidden="true" />
          The wars, year by year
        </h1>
        <FamousToggle on={topOnly} onChange={setTopOnly} note={`${top} wars to remember`} />
      </header>

      <ol className="mt-3 grid gap-4">
        {periods.map((p) => {
          const wars = byPeriod.get(p.id);
          if (!wars?.length) return null;
          const tone = chapterTone(p.order);
          return (
            <li key={p.id}>
              <h2 className="px-1" style={{ color: tone.ink }}>
                <span className="block text-[11px] font-bold tracking-wider uppercase opacity-80">{p.years}</span>
                <span className="block text-[15px] leading-tight font-bold tracking-tight">{p.title}</span>
              </h2>
              <ol className="mt-1.5 grid gap-2 border-l-2 pl-3" style={{ borderColor: tone.line }}>
                {wars.map((w) => (
                  <li key={w.id}>
                    <Link href={w.href} className="block rounded-2xl border border-border bg-card p-3 transition-colors hover:border-fg/30">
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="text-[12px] font-bold text-muted tabular-nums">{w.when}</span>
                        {w.series && <span className="text-[11px] font-semibold text-muted">{w.series.title} · {w.series.n} of {w.series.of}</span>}
                      </span>
                      <span className="mt-0.5 block text-[15.5px] leading-tight font-bold tracking-tight">{w.name}</span>
                      <span className="mt-2 grid gap-1">
                        {w.sides.map((s) => (
                          <span key={s.key} className="flex items-center justify-between gap-2 text-[13px]">
                            <span className="min-w-0 truncate font-semibold">{s.label}</span>
                            <Mark result={s.result} />
                          </span>
                        ))}
                      </span>
                      {w.outcome && <span className="mt-2 line-clamp-2 block text-[13px] leading-snug text-fg/75">{w.outcome}</span>}
                    </Link>
                  </li>
                ))}
              </ol>
            </li>
          );
        })}
      </ol>
    </main>
    </>
  );
}

function Mark({ result }: { result?: WarSide["result"] }) {
  if (result === "won") return <span className="inline-flex shrink-0 items-center gap-1 text-[12px] font-bold text-good"><Check className="size-3.5" aria-hidden="true" strokeWidth={3} /> Won</span>;
  if (result === "lost") return <span className="inline-flex shrink-0 items-center gap-1 text-[12px] font-bold text-bad"><X className="size-3.5" aria-hidden="true" strokeWidth={3} /> Lost</span>;
  if (result === "draw") return <span className="inline-flex shrink-0 items-center gap-1 text-[12px] font-bold text-muted"><Minus className="size-3.5" aria-hidden="true" strokeWidth={3} /> Draw</span>;
  return null;
}
