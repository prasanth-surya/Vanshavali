"use client";

import { ChevronDown, Crown, Footprints, Swords } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Portrait } from "@/components/portrait";
import { SearchButton, SearchModal } from "@/app/_tree/search-modal";
import { FamousToggle, Switch } from "@/app/_tree/switches";
import { chapterTone } from "@/lib/tree/tones";
import type { TreeNode } from "@/lib/tree/tree";
import { rankOf } from "@/lib/tree/tour";
import { PhoneTour } from "./phone-tour";
import type { CanvasWorld } from "@/lib/tree/world";
import type { FindItem } from "@/lib/search";
import { useAllWorld } from "@/app/_tree/use-all-world";

// The phone view of the people canvas: the chapters as a list of cards,
// each opening into its rulers in order, then the rest of the family; a
// tap on a person goes to their page. Same data as the canvas, no panning.
export function PhoneView({ famous }: { famous: CanvasWorld }) {
  const router = useRouter();
  const params = useSearchParams();
  const [famousOnly, setFamousOnly] = useState(true);
  // Everyone is fetched the first time the switch is turned off or the search box is used.
  const { all, loaded, loading, loadAll } = useAllWorld();
  const world = famousOnly ? famous : (all ?? famous);
  const findItems = useMemo<FindItem[]>(() => {
    const src = all ?? famous;
    const out: FindItem[] = src.people.map((n) => ({ id: n.id, name: n.name, otherNames: [...(n.otherNames ?? []), ...(n.epithet ? [n.epithet] : [])], note: n.ruled ? n.ruled.replace(/^Ruled\s+/, "ruled ") : n.lived, kind: "person", href: n.href }));
    const seen = new Set<string>();
    for (const n of src.people)
      for (const b of n.battles) {
        if (seen.has(b.id)) continue;
        seen.add(b.id);
        out.push({ id: b.id, name: b.name, note: b.when, kind: "war", href: b.href });
      }
    for (const c of src.chapters) out.push({ id: c.id, name: c.title, note: c.years, kind: "chapter" });
    return out;
  }, [all, famous]);
  const [open, setOpen] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const openChapter = (id: string) => {
    setOpen(id);
    requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };
  // The tour of one chapter, over the list. ?tour=mughal opens on it.
  const [tour, setTour] = useState<string | null>(() => (params.get("tour") ? `chapter:${params.get("tour")}` : null));
  const byChapter = useMemo(() => {
    const m = new Map<string, TreeNode[]>();
    for (const n of world.people) m.set(world.chapterOf[n.id], [...(m.get(world.chapterOf[n.id]) ?? []), n]);
    return m;
  }, [world]);
  const eventsByChapter = useMemo(() => {
    const m = new Map<string, CanvasWorld["events"]>();
    for (const e of world.events) m.set(world.chapterOf[e.id], [...(m.get(world.chapterOf[e.id]) ?? []), e]);
    return m;
  }, [world]);
  const byYear = (a: { year?: number }, b: { year?: number }) => (a.year ?? 9999) - (b.year ?? 9999);
  const rank = rankOf;

  return (
    <main className="mx-auto min-h-dvh w-full max-w-xl px-3 pt-3 pb-16">
      <header className="rounded-2xl border border-border bg-card p-3 shadow-[0_8px_24px_-12px_rgb(0_0_0/0.4)]">
        <p className="text-xs text-muted">Vanshavali · the history of India</p>
        <h1 className="mt-0.5 flex items-center gap-2 text-lg font-semibold tracking-tight">
          <Crown className="size-5 text-accent" aria-hidden="true" />
          India&apos;s story, chapter by chapter
        </h1>
        <Switch current="people" />
        <FamousToggle on={famousOnly} onChange={(on) => { if (!on) void loadAll(); setFamousOnly(on); }} note={loading ? "Loading everyone…" : `${famous.people.length} people to remember`} />
        <nav aria-label="More" className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[12px] font-medium">
          <Link href="/map" className="text-muted underline-offset-4 hover:underline">Map</Link>
          <Link href="/text" className="text-muted underline-offset-4 hover:underline">Text version</Link>
          <Link href="/changes" className="text-muted underline-offset-4 hover:underline">What changed</Link>
        </nav>
        <SearchButton onOpen={() => { if (!loaded) void loadAll(); setSearchOpen(true); }} className="mt-2 h-10 w-full justify-start text-[14px]" />
        <SearchModal
          open={searchOpen}
          onClose={() => setSearchOpen(false)}
          items={findItems}
          chapters={world.chapters.map((c) => ({ id: c.id, title: c.title, years: c.years, order: c.order }))}
          onPick={(it) => {
            if (it.kind === "chapter") openChapter(it.id);
            else if (it.href) router.push(it.href);
          }}
          onChapter={openChapter}
          onTour={(id) => setTour(id)}
        />
      </header>

      <ol className="mt-3 grid gap-2.5">
        {world.chapters.map((c) => {
          const tone = chapterTone(c.order);
          const people = (byChapter.get(c.id) ?? []).slice().sort(byYear);
          const rulers = people.filter((n) => n.role === "emperor");
          const others = people.filter((n) => n.role !== "emperor");
          const events = (eventsByChapter.get(c.id) ?? []).slice();
          const isOpen = open === c.id;
          return (
            <li key={c.id} id={c.id} className="scroll-mt-3 overflow-hidden rounded-2xl border" style={{ background: tone.wash, borderColor: tone.line }}>
              <button type="button" onClick={(e) => { setOpen(isOpen ? null : c.id); if (!isOpen) { const li = e.currentTarget.parentElement; requestAnimationFrame(() => li?.scrollIntoView({ behavior: "smooth", block: "start" })); } }} aria-expanded={isOpen} className="flex w-full items-start gap-3 p-3.5 text-left">
                <span className="min-w-0 flex-1">
                  <span className="block text-[11px] font-bold tracking-wider uppercase" style={{ color: tone.ink }}>{c.years}</span>
                  <span className="mt-0.5 block text-[17px] leading-tight font-bold tracking-tight" style={{ color: tone.ink }}>{c.title}</span>
                  {!isOpen && <span className="mt-1 line-clamp-2 block text-[13px] leading-snug text-fg/75">{c.hook}</span>}
                  {!isOpen && c.portraits.length > 0 && (
                    <span className="mt-2 flex gap-1.5">
                      {c.portraits.map((src) => (
                        <Portrait key={src} src={src} name="" role="emperor" size={28} />
                      ))}
                    </span>
                  )}
                </span>
                <ChevronDown className={`mt-1 size-5 shrink-0 text-muted transition-transform ${isOpen ? "rotate-180" : ""}`} aria-hidden="true" />
              </button>
              {isOpen && (
                <div className="border-t bg-card/70 px-3 pt-2 pb-3" style={{ borderColor: tone.line }}>
                  <p className="px-1 py-2 text-[13px] leading-snug text-fg/80">{c.hook}</p>
                  <button type="button" onClick={() => setTour(c.id)} className="mx-1 mb-1 inline-flex h-10 w-[calc(100%-0.5rem)] items-center justify-center gap-2 rounded-xl border text-[14px] font-semibold" style={{ borderColor: tone.line, color: tone.ink }}>
                    <Footprints className="size-4" aria-hidden="true" />
                    Take the tour
                  </button>
                  {rulers.length > 0 && <Group title="Rulers, in order" people={rulers} rank={rank} />}
                  {others.length > 0 && <Group title="Family and others" people={others} rank={rank} />}
                  {events.length > 0 && (
                    <section className="mt-2">
                      <h3 className="px-1 text-[11px] font-bold tracking-wider text-muted uppercase">What happened</h3>
                      <ul className="mt-1 grid gap-1">
                        {events.map((e) => (
                          <li key={e.id}>
                            <Link href={e.href} className="flex items-baseline gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-fg/6">
                              <span className="w-24 shrink-0 text-[12px] font-semibold text-muted tabular-nums">{e.when}</span>
                              <span className="min-w-0 flex-1 text-[14px] leading-snug font-semibold">{e.name}</span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {tour && <PhoneTour world={world} chapter={tour} short={famousOnly} onShort={setFamousOnly} onChapter={setTour} onClose={() => setTour(null)} />}
    </main>
  );
}

function Group({ title, people, rank }: { title: string; people: TreeNode[]; rank: (n: TreeNode) => string }) {
  return (
    <section className="mt-2">
      <h3 className="px-1 text-[11px] font-bold tracking-wider text-muted uppercase">{title}</h3>
      <ul className="mt-1 grid gap-1">
        {people.map((n) => (
          <li key={n.id}>
            <Link href={n.href} className="flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-fg/6">
              <Portrait src={n.portrait} name={n.name} role={n.role} size={40} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14.5px] leading-tight font-bold">{n.name}</span>
                <span className="block truncate text-[12px] text-muted">
                  {rank(n)} · {n.ruled ? n.ruled.replace(/^Ruled\s+/, "ruled ") : n.lived}
                </span>
              </span>
              {n.battles.length > 0 && (
                <span className="inline-flex shrink-0 items-center gap-1 text-[11.5px] font-semibold text-bad">
                  <Swords className="size-3.5" aria-hidden="true" />
                  {n.battles.length}
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
