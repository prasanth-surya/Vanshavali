"use client";

import { ArrowLeftRight, Check, Minus, Search, Shuffle, X } from "lucide-react";
import Link from "next/link";
import { Tip } from "@/components/tooltip";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useState, type ReactNode } from "react";
import { Portrait } from "@/components/portrait";
import { ordinal } from "@/components/history-ui";
import { Navbar } from "@/components/navbar";
import type { Fact } from "@/lib/compare";

const yearText = (y: number) => (y < 0 ? `${-y} BCE` : `${y}`);

// Two rulers side by side: the same facts in the same order for both, the
// bigger number marked, their lives on one bar of years.
export function Compare({ facts }: { facts: Fact[] }) {
  const params = useSearchParams();
  const bySlug = useMemo(() => new Map(facts.map((f) => [f.slug, f])), [facts]);
  const pick = (slug: string | null, fallback: string) => bySlug.get(slug ?? "") ?? bySlug.get(fallback) ?? facts[0];
  const [a, setA] = useState<Fact>(() => pick(params.get("a"), "akbar"));
  const [b, setB] = useState<Fact>(() => pick(params.get("b"), "ashoka"));
  // The pair lives in the URL, so a comparison can be shared.
  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set("a", a.slug);
    url.searchParams.set("b", b.slug);
    window.history.replaceState(null, "", url);
  }, [a, b]);
  const random = useCallback(() => {
    const rulers = facts.filter((f) => f.role === "emperor");
    const x = rulers[Math.floor(Math.random() * rulers.length)];
    let y = rulers[Math.floor(Math.random() * rulers.length)];
    while (y.id === x.id) y = rulers[Math.floor(Math.random() * rulers.length)];
    setA(x);
    setB(y);
  }, [facts]);

  const won = (f: Fact) => f.wars.filter((w) => w.result === "won").length;
  const lost = (f: Fact) => f.wars.filter((w) => w.result === "lost").length;
  const rows: Row[] = [
    { label: "Lived", a: a.lived, b: b.lived },
    { label: "Years lived", a: a.years, b: b.years, more: true },
    { label: "Throne", a: a.throne ?? "None", b: b.throne ?? "None" },
    { label: "Place in the line", a: a.nth ? `${ordinal(a.nth)} ${a.rankWord ?? "ruler"}` : a.rankWord ?? "NA", b: b.nth ? `${ordinal(b.nth)} ${b.rankWord ?? "ruler"}` : b.rankWord ?? "NA" },
    { label: "Ruled", a: a.ruled ?? "NA", b: b.ruled ?? "NA" },
    { label: "Years on the throne", a: a.reignYears, b: b.reignYears, more: true },
    { label: "Children", a: a.children, b: b.children, more: true },
    { label: "Wives or husbands", a: a.wives, b: b.wives, more: true },
    { label: "Wars fought", a: a.wars.length, b: b.wars.length, more: true },
    { label: "Wars won", a: won(a), b: won(b), more: true },
    { label: "Wars lost", a: lost(a), b: lost(b), more: false },
  ];
  // One bar of years for both lives, from the earlier birth to the later death.
  const from = Math.min(a.born ?? a.died ?? 0, b.born ?? b.died ?? 0) - 10;
  const to = Math.max(a.died ?? a.born ?? 0, b.died ?? b.born ?? 0) + 10;
  const pct = (y: number) => `${Math.min(100, Math.max(0, ((y - from) / (to - from || 1)) * 100))}%`;

  return (
    <>
    <Navbar current="compare" />
    <main className="mx-auto min-h-dvh w-full max-w-4xl px-3 pt-3 pb-16 sm:px-6">
      <header className="rounded-2xl border border-border bg-card p-4 shadow-[0_8px_24px_-12px_rgb(0_0_0/0.4)]">
        <p className="text-xs text-muted">Vanshavali · the history of India</p>
        <h1 className="mt-0.5 flex items-center gap-2 text-lg font-semibold tracking-tight">
          <ArrowLeftRight className="size-5 text-accent" aria-hidden="true" />
          Compare two rulers
        </h1>
      </header>

      <section className="mt-3 grid grid-cols-[1fr_auto_1fr] items-start gap-2 sm:gap-4">
        <Picker who={a} facts={facts} onPick={setA} other={b.id} />
        <div className="flex flex-col items-center gap-2 pt-10">
          <Tip content="Swap sides">
            <button type="button" onClick={() => { setA(b); setB(a); }} aria-label="Swap sides" className="grid size-10 place-items-center rounded-full border border-border bg-card text-muted transition-colors hover:text-fg">
              <ArrowLeftRight className="size-4" aria-hidden="true" />
            </button>
          </Tip>
          <Tip content="Pick two at random">
            <button type="button" onClick={random} aria-label="Pick two at random" className="grid size-10 place-items-center rounded-full border border-border bg-card text-muted transition-colors hover:text-fg">
              <Shuffle className="size-4" aria-hidden="true" />
            </button>
          </Tip>
        </div>
        <Picker who={b} facts={facts} onPick={setB} other={a.id} />
      </section>

      {/* Both lives on one bar of years: grey for the life, accent for the reign. */}
      <section className="mt-3 rounded-2xl border border-border bg-card px-4 py-3">
        {[a, b].map((f) => (
          <div key={f.id} className="flex items-center gap-3 py-1.5">
            <span className="w-28 shrink-0 truncate text-[12px] font-semibold text-muted sm:w-40">{f.name}</span>
            <div className="relative h-3 flex-1 rounded-full bg-fg/8">
              {f.born !== undefined && f.died !== undefined && <div className="absolute inset-y-0 rounded-full bg-fg/25" style={{ left: pct(f.born), width: `calc(${pct(f.died)} - ${pct(f.born)})` }} />}
              {f.reign && (
                <Tip content={`Ruled ${yearText(f.reign[0])} – ${yearText(f.reign[1])}`}>
                  <div className="absolute inset-y-0 rounded-full bg-accent" style={{ left: pct(f.reign[0]), width: `calc(${pct(f.reign[1])} - ${pct(f.reign[0])})` }} />
                </Tip>
              )}
            </div>
          </div>
        ))}
        <div className="mt-1 flex justify-between pl-[7.75rem] text-[11px] text-muted tabular-nums sm:pl-[10.75rem]">
          <span>{yearText(from)}</span>
          <span>{yearText(to)}</span>
        </div>
      </section>

      <section className="mt-3 overflow-hidden rounded-2xl border border-border bg-card">
        {rows.map((r) => (
          <Line key={r.label} row={r} />
        ))}
        <Block label="Wars" a={<WarList f={a} align="left" />} b={<WarList f={b} align="right" />} aName={a.name} bName={b.name} />
        <Block label="Remember" a={<p>{a.hook ?? "NA"}</p>} b={<p className="sm:text-right">{b.hook ?? "NA"}</p>} aName={a.name} bName={b.name} />
        <div className="grid grid-cols-2 gap-3 border-t border-border/70 px-3 py-3 text-[13px] font-semibold sm:grid-cols-[1fr_auto_1fr]">
          <Link href={a.href} className="text-accent hover:underline underline-offset-4">Full page for {a.name} →</Link>
          <span className="hidden w-36 sm:block" />
          <Link href={b.href} className="text-right text-accent hover:underline underline-offset-4">Full page for {b.name} →</Link>
        </div>
      </section>
    </main>
    </>
  );
}

// A longer fact for both: three columns on a desk, stacked on a phone.
function Block({ label, a, b, aName, bName }: { label: string; a: ReactNode; b: ReactNode; aName: string; bName: string }) {
  return (
    <div className="border-t border-border/70 px-3 py-3 text-[13px] leading-snug">
      <p className="text-center text-[11px] font-bold tracking-wider text-muted uppercase sm:hidden">{label}</p>
      <div className="grid gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-start">
        <div className="min-w-0">
          <p className="mb-1 text-[11px] font-bold text-muted sm:hidden">{aName}</p>
          {a}
        </div>
        <span className="hidden w-36 pt-0.5 text-center text-[11px] font-bold tracking-wider text-muted uppercase sm:block">{label}</span>
        <div className="min-w-0">
          <p className="mb-1 text-[11px] font-bold text-muted sm:hidden">{bName}</p>
          {b}
        </div>
      </div>
    </div>
  );
}

type Row = { label: string; a: string | number | undefined; b: string | number | undefined; more?: boolean };

// One fact for both: the bigger number marked in accent when more is better.
function Line({ row }: { row: Row }) {
  const show = (v: string | number | undefined) => (v === undefined ? "NA" : `${v}`);
  const num = typeof row.a === "number" && typeof row.b === "number" && row.a !== row.b;
  const aWins = num && row.more !== undefined && (row.more ? (row.a as number) > (row.b as number) : (row.a as number) < (row.b as number));
  const bWins = num && row.more !== undefined && !aWins;
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center border-t border-border/70 px-3 py-2.5 text-[14px] first:border-t-0">
      <span className={`min-w-0 pr-2 text-[13px] font-bold tabular-nums sm:text-[14px] ${aWins ? "text-accent" : ""}`}>{show(row.a)}</span>
      <span className="w-20 text-center text-[10.5px] font-bold tracking-wider text-muted uppercase sm:w-36 sm:text-[11px]">{row.label}</span>
      <span className={`min-w-0 pl-2 text-right text-[13px] font-bold tabular-nums sm:text-[14px] ${bWins ? "text-accent" : ""}`}>{show(row.b)}</span>
    </div>
  );
}

function WarList({ f, align }: { f: Fact; align: "left" | "right" }) {
  if (!f.wars.length) return <p className={`text-muted ${align === "right" ? "sm:text-right" : ""}`}>No wars on record</p>;
  return (
    <ul className={`grid gap-1 ${align === "right" ? "sm:text-right" : ""}`}>
      {f.wars.slice(0, 6).map((w) => (
        <li key={w.id} className={`flex items-center gap-1.5 ${align === "right" ? "sm:flex-row-reverse" : ""}`}>
          {w.result === "won" ? <Check className="size-3.5 shrink-0 text-good" aria-label="Won" strokeWidth={3} /> : w.result === "lost" ? <X className="size-3.5 shrink-0 text-bad" aria-label="Lost" strokeWidth={3} /> : <Minus className="size-3.5 shrink-0 text-muted" aria-label="No clear winner" strokeWidth={3} />}
          <Link href={w.href} className="min-w-0 truncate hover:underline underline-offset-4">{w.name}</Link>
          <span className="shrink-0 text-[11.5px] text-muted tabular-nums">{yearText(w.year)}</span>
        </li>
      ))}
      {f.wars.length > 6 && <li className="text-[12px] text-muted">+{f.wars.length - 6} more</li>}
    </ul>
  );
}

// Who stands on one side: their face and name, and a box to change them.
function Picker({ who, facts, onPick, other }: { who: Fact; facts: Fact[]; onPick: (f: Fact) => void; other: string }) {
  const [q, setQ] = useState("");
  const listId = useId();
  const matches = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return [];
    const score = (f: Fact) => Math.min(...[f.name, ...(f.otherNames ?? [])].map((raw) => { const n = raw.toLowerCase(); return n.startsWith(s) ? 0 : n.split(/\s+/).some((w) => w.startsWith(s)) ? 1 : n.includes(s) ? 2 : 9; }));
    return facts.map((f) => ({ f, s: score(f) })).filter((x) => x.s < 9 && x.f.id !== other).sort((x, y) => x.s - y.s).slice(0, 6).map((x) => x.f);
  }, [q, facts, other]);
  return (
    <div className="rounded-2xl border border-border bg-card p-3">
      <div className="flex flex-col items-center text-center">
        <Portrait src={who.portrait} name={who.name} role={who.role} size={72} className="ring-4 ring-accent/30" />
        <h2 className="mt-2 text-[16px] leading-tight font-bold tracking-tight">{who.name}</h2>
        {who.epithet && <p className="text-[12.5px] text-accent">{who.epithet}</p>}
        <p className="mt-0.5 text-[11.5px] text-muted">{who.chapter}</p>
      </div>
      <div className="relative mt-3">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && matches[0]) { onPick(matches[0]); setQ(""); } else if (e.key === "Escape") setQ(""); }}
          placeholder="Change to…"
          aria-label="Change this person"
          aria-controls={listId}
          autoComplete="off"
          className="h-10 w-full rounded-xl border border-border bg-bg pr-3 pl-9 text-sm text-fg transition-colors placeholder:text-muted focus:border-fg/40 focus:outline-none"
        />
        {matches.length > 0 && (
          <ul id={listId} className="absolute inset-x-0 top-11 z-10 overflow-hidden rounded-xl border border-border bg-card shadow-lg">
            {matches.map((f) => (
              <li key={f.id}>
                <button type="button" onClick={() => { onPick(f); setQ(""); }} className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] hover:bg-fg/6">
                  <Portrait src={f.portrait} name={f.name} role={f.role} size={28} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{f.name}</span>
                    <span className="block truncate text-[11px] text-muted">{f.throne ?? f.chapter} · {f.lived}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
