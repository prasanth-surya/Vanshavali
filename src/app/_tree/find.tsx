"use client";

import { BookOpen, MapPin, Search, Swords } from "lucide-react";
import { useId, useState } from "react";
import { matchItems, type FindItem } from "@/lib/search";

const kindIcon = { war: Swords, chapter: BookOpen, place: MapPin } as const;

// Find looks a person, a war or a chapter up by name, forgiving the
// spelling, and hands the pick back to the page.
export function Find({ items, onPick, placeholder = "Find a person, a war or a chapter", onFocus }: { items: FindItem[]; onPick: (item: FindItem) => void; placeholder?: string; onFocus?: () => void }) {
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const listId = useId();
  const matches = matchItems(items, q);

  function pick(it: FindItem) {
    onPick(it);
    setQ("");
    setActive(0);
  }

  return (
    <div className="relative">
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
      <input
        type="search"
        value={q}
        onFocus={onFocus}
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
          else if (e.key === "Escape") setQ("");
        }}
        placeholder={placeholder}
        aria-label={placeholder}
        aria-controls={listId}
        autoComplete="off"
        className="h-10 w-full rounded-xl border border-border bg-bg pr-3 pl-9 text-sm text-fg transition-colors placeholder:text-muted focus:border-fg/40 focus:outline-none"
      />
      {matches.length > 0 && (
        <ul id={listId} role="listbox" className="absolute inset-x-0 top-12 z-20 rounded-xl border border-border bg-card p-1 shadow-[0_16px_40px_-16px_rgb(0_0_0/0.45)]">
          {matches.map((it, i) => {
            const Icon = it.kind === "person" ? null : kindIcon[it.kind];
            return (
              <li key={`${it.kind}:${it.id}`} role="option" aria-selected={i === active}>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pick(it)}
                  className={`flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-sm ${i === active ? "bg-fg/8" : "hover:bg-fg/6"}`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    {Icon && <Icon className={`size-3.5 shrink-0 ${it.kind === "war" ? "text-bad" : "text-muted"}`} aria-hidden="true" />}
                    <span className="truncate font-medium">{it.name}</span>
                  </span>
                  {it.note && <span className="shrink-0 text-xs text-muted tabular-nums">{it.note}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
