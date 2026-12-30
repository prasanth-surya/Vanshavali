"use client";

import { BookOpen, Eye, EyeOff, Footprints, Search, Swords, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Tip } from "@/components/tooltip";
import { matchItems, type FindItem } from "@/lib/search";
import { chapterTone } from "@/lib/tree/tones";

export type ModalChapter = { id: string; title: string; years: string; order: number; off?: boolean };

// The search box in the top bar. It only opens the modal; typing happens there.
export function SearchButton({ onOpen, className = "" }: { onOpen: () => void; className?: string }) {
  return (
    <button type="button" onClick={onOpen} aria-label="Search" aria-haspopup="dialog" className={`inline-flex h-8 items-center gap-2 rounded-xl border border-border bg-bg px-2.5 text-[12px] text-muted transition-colors hover:border-fg/40 hover:text-fg ${className}`}>
      <Search className="size-3.5 shrink-0" aria-hidden="true" />
      <span className="max-sm:hidden">Search</span>
      <kbd className="ml-auto rounded-md border border-border bg-card px-1.5 py-px font-sans text-[10.5px] text-muted max-md:hidden">Ctrl K</kbd>
    </button>
  );
}

// Ctrl K (or Cmd K), and / when not typing, open the search.
export function useSearchShortcut(onOpen: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = ["INPUT", "TEXTAREA", "SELECT"].includes((e.target as HTMLElement | null)?.tagName ?? "");
      if ((e.key === "k" || e.key === "K") && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        onOpen();
      } else if (e.key === "/" && !typing) {
        e.preventDefault();
        onOpen();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onOpen]);
}

const kindIcon = { war: Swords, chapter: BookOpen, place: BookOpen } as const;
const groupWord: Record<FindItem["kind"], string> = { person: "People", war: "Wars", chapter: "Chapters", place: "Places" };

// The search modal: one box in the middle of the screen. Before you type it
// is the table of contents, the chapters in order; as you type, people, wars
// and chapters that match, forgiving the spelling. Arrow keys move, Enter
// opens, Escape closes.
export function SearchModal({
  open,
  onClose,
  items,
  chapters,
  onPick,
  onChapter,
  onTour,
  onToggle,
  onShowAll,
  onShowOne,
  placeholder = "Find a person, a war or a chapter",
}: {
  open: boolean;
  onClose: () => void;
  items: FindItem[];
  chapters: ModalChapter[];
  onPick: (item: FindItem) => void;
  onChapter: (id: string) => void;
  onTour?: (id: string) => void;
  onToggle?: (id: string) => void;
  onShowAll?: () => void;
  onShowOne?: () => void;
  placeholder?: string;
}) {
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();
  const matches = matchItems(items, q, 14);
  // Stays mounted a moment after closing, for the way out.
  const [shown, setShown] = useState(open);
  const [closing, setClosing] = useState(false);
  useEffect(() => {
    if (open) {
      const t = setTimeout(() => {
        setClosing(false);
        setShown(true);
        setQ("");
        setActive(0);
        input.current?.focus();
      }, 0);
      return () => clearTimeout(t);
    }
    const t0 = setTimeout(() => setClosing(true), 0);
    const t = setTimeout(() => {
      setShown(false);
      setClosing(false);
    }, 170);
    return () => {
      clearTimeout(t0);
      clearTimeout(t);
    };
  }, [open]);
  // Take the focus once the box is in the page.
  useEffect(() => {
    if (shown && open) input.current?.focus();
  }, [shown, open]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!shown || typeof document === "undefined") return null;

  const pick = (it: FindItem) => {
    onClose();
    onPick(it);
  };
  const groups = (["person", "war", "chapter", "place"] as const).map((k) => ({ kind: k, items: matches.filter((m) => m.kind === k) })).filter((g) => g.items.length);
  const anyOff = chapters.some((c) => c.off);

  return createPortal(
    <div className="fixed inset-0 z-[100]" role="dialog" aria-modal="true" aria-label="Search">
      <button type="button" aria-label="Close search" onClick={onClose} className={`${closing ? "scrim-out" : "scrim-in"} absolute inset-0 !cursor-default bg-fg/25 backdrop-blur-[2px]`} />
      <div className={`${closing ? "modal-out" : "modal-in"} absolute inset-0 flex flex-col bg-card sm:inset-x-auto sm:top-[10vh] sm:left-1/2 sm:max-h-[min(30rem,72vh)] sm:w-[min(38rem,calc(100vw-2rem))] sm:[--modal-x:-50%] sm:rounded-2xl sm:border sm:border-border sm:shadow-[0_24px_64px_-24px_rgb(0_0_0/0.6)]`}>
        <div className="flex items-center gap-2 border-b border-border px-3">
          <Search className="size-4 shrink-0 text-muted" aria-hidden="true" />
          <input
            ref={input}
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((a) => Math.min(a + 1, matches.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => Math.max(a - 1, 0));
              } else if (e.key === "Enter" && matches[active]) pick(matches[active]);
            }}
            placeholder={placeholder}
            aria-label={placeholder}
            aria-controls={listId}
            autoComplete="off"
            className="h-14 min-w-0 flex-1 bg-transparent text-[15px] text-fg outline-none placeholder:text-muted [&::-webkit-search-cancel-button]:appearance-none"
          />
          <button type="button" onClick={onClose} aria-label="Close" className="grid size-8 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-fg/8 hover:text-fg">
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          {q.trim() === "" ? (
            <>
              <div className="sticky -top-2 z-10 -mx-2 -mt-2 flex items-baseline justify-between gap-3 bg-card/95 px-4 pt-3 pb-1.5 backdrop-blur-sm">
                <p className="text-[11px] font-bold tracking-wider text-muted uppercase">Chapters, oldest first</p>
                {onShowAll && onShowOne && (anyOff ? (
                  <button type="button" onClick={onShowAll} className="text-[12px] font-medium text-accent hover:underline underline-offset-4">
                    Show all
                  </button>
                ) : (
                  <button type="button" onClick={onShowOne} className="text-[12px] font-medium text-muted hover:text-fg hover:underline underline-offset-4">
                    Show one at a time
                  </button>
                ))}
              </div>
              <ol className="grid grid-cols-[minmax(0,1fr)] gap-0.5" aria-label="Chapters">
                {chapters.map((c) => (
                  <li key={c.id} className={`flex min-w-0 items-center gap-1 rounded-xl ${c.off ? "opacity-55" : ""}`}>
                    <button type="button" onClick={() => { onClose(); onChapter(c.id); }} className="flex min-w-0 flex-1 items-baseline justify-between gap-3 rounded-xl px-2.5 py-2 text-left text-[14px] transition-colors hover:bg-fg/6">
                      <span className="flex min-w-0 items-baseline gap-2.5">
                        <span className="inline-block size-2.5 shrink-0 translate-y-px rounded-full" style={{ background: chapterTone(c.order).dot }} aria-hidden="true" />
                        <span className="min-w-0 truncate font-medium">{c.title}</span>
                      </span>
                      <span className="shrink-0 text-[12px] text-muted tabular-nums">{c.years}</span>
                    </button>
                    {onTour && (
                      <Tip content="Take the tour">
                        <button type="button" onClick={() => { onClose(); onTour(c.id); }} aria-label={`Take the tour of ${c.title}`} className="grid size-9 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-fg/8 hover:text-fg">
                          <Footprints className="size-4" aria-hidden="true" />
                        </button>
                      </Tip>
                    )}
                    {onToggle && (
                      <Tip content={c.off ? "Show this chapter" : "Hide this chapter"}>
                        <button type="button" onClick={() => onToggle(c.id)} aria-pressed={!c.off} aria-label={c.off ? `Show ${c.title}` : `Hide ${c.title}`} className="grid size-9 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-fg/8 hover:text-fg">
                          {c.off ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
                        </button>
                      </Tip>
                    )}
                  </li>
                ))}
              </ol>
            </>
          ) : matches.length === 0 ? (
            <p className="px-3 py-8 text-center text-[14px] text-muted">Nothing called that. Try another spelling, or a part of the name.</p>
          ) : (
            <ul id={listId} role="listbox" className="grid grid-cols-[minmax(0,1fr)] gap-0.5">
              {groups.map((g) => (
                <li key={g.kind}>
                  <p className="sticky -top-2 z-10 -mx-2 bg-card/95 px-4.5 pt-3 pb-1.5 text-[11px] font-bold tracking-wider text-muted uppercase backdrop-blur-sm">{groupWord[g.kind]}</p>
                  <ul className="grid gap-0.5">
                    {g.items.map((it) => {
                      const i = matches.indexOf(it);
                      const Icon = it.kind === "person" ? null : kindIcon[it.kind];
                      return (
                        <li key={`${it.kind}:${it.id}`} role="option" aria-selected={i === active}>
                          <button type="button" onMouseEnter={() => setActive(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(it)} className={`flex w-full items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left text-[14px] ${i === active ? "bg-fg/8" : "hover:bg-fg/6"}`}>
                            <span className="flex min-w-0 items-center gap-2">
                              {Icon && <Icon className={`size-3.5 shrink-0 ${it.kind === "war" ? "text-bad" : "text-muted"}`} aria-hidden="true" />}
                              <span className="truncate font-medium">{it.name}</span>
                            </span>
                            {it.note && <span className="shrink-0 text-[12px] text-muted tabular-nums">{it.note}</span>}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </li>
              ))}
            </ul>
          )}
        </div>
        <p className="border-t border-border px-4 py-2 text-[11px] text-muted max-sm:hidden">↑ ↓ to move · Enter to open · Esc to close</p>
      </div>
    </div>,
    document.body,
  );
}
