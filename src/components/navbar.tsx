"use client";

import { ArrowLeftRight, Crown, GraduationCap, Landmark, MapPin, Menu, Swords, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { SearchButton, SearchModal, useSearchShortcut, type ModalChapter } from "@/app/_tree/search-modal";
import type { View } from "@/app/_tree/switches";
import { asset } from "@/lib/base";
import type { FindItem } from "@/lib/search";

// The bar along the top of every page. Height in px, for the canvases to
// start below it.
export const NAV_H = 52;

const tabs: { view: View; href: string; icon: typeof Users; text: string }[] = [
  { view: "people", href: "/", icon: Users, text: "People" },
  { view: "wars", href: "/wars", icon: Swords, text: "Wars" },
  { view: "compare", href: "/compare", icon: ArrowLeftRight, text: "Compare" },
  { view: "quiz", href: "/quiz", icon: GraduationCap, text: "Quiz" },
  { view: "map", href: "/map", icon: MapPin, text: "Map" },
  { view: "states", href: "/states", icon: Landmark, text: "States" },
];

// Navbar: the brand, the five views, the text version and what changed,
// and search. A canvas passes its own menu and search; every other page
// gets a search that fetches the site's list and navigates.
export function Navbar({ current, onMenu, menuOpen, onSearch }: { current?: View; onMenu?: () => void; menuOpen?: boolean; onSearch?: () => void }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<{ items: FindItem[]; chapters: (ModalChapter & { href: string })[] } | null>(null);
  const loading = useRef(false);
  const load = useCallback(() => {
    if (data || loading.current) return;
    loading.current = true;
    fetch(asset("/data/search.json"))
      .then((r) => r.json())
      .then((d) => setData(d))
      .catch(() => {
        loading.current = false;
      });
  }, [data]);
  const openSearch = useCallback(() => {
    if (onSearch) return onSearch();
    load();
    setOpen(true);
  }, [onSearch, load]);
  // The shortcut belongs to the canvas when it has its own search.
  useSearchShortcut(onSearch ? () => {} : openSearch);
  useEffect(() => {
    if (open) load();
  }, [open, load]);
  const go = (href: string) => router.push(href);

  return (
    <>
      {/* Ink bar, like the quick-look cards: brand left, the views in the
          middle, search right. The views sit dead centre on wide screens. */}
      <header className="sticky top-0 z-30 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 border-b border-white/10 bg-nav/88 px-3 text-nav-fg shadow-[inset_0_1px_0_rgb(255_255_255/0.07),0_12px_32px_-20px_rgb(0_0_0/0.7)] backdrop-blur-xl md:grid-cols-[1fr_auto_1fr]" style={{ height: NAV_H }}>
        <div className="flex min-w-0 items-center gap-1">
          {onMenu && (
            <button type="button" onClick={onMenu} aria-label="Menu" aria-expanded={menuOpen} className="grid size-9 shrink-0 place-items-center rounded-xl text-nav-fg transition-colors hover:bg-white/10">
              <Menu className="size-5" aria-hidden="true" />
            </button>
          )}
          <Link href="/" className="flex shrink-0 items-center gap-1.5 rounded-lg pr-1 text-[15px] font-semibold tracking-tight text-nav-fg">
            <Crown className="size-4.5 text-[oklch(0.78_0.14_45)]" aria-hidden="true" />
            <span className="max-[400px]:sr-only">Vanshavali</span>
          </Link>
        </div>
        <nav aria-label="View" className="flex items-center justify-center">
          <div className="flex h-9 rounded-xl bg-white/8 p-0.5 text-[12.5px] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.1)]">
            {tabs.map((t) => (
              <Link key={t.view} href={t.href} aria-current={current === t.view ? "page" : undefined} className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2 font-semibold whitespace-nowrap transition-colors sm:px-3 ${current === t.view ? "bg-nav-fg text-nav shadow-sm" : "text-nav-fg/75 hover:bg-white/10 hover:text-nav-fg"}`}>
                <t.icon className="size-3.5 shrink-0" aria-hidden="true" />
                {/* On phones the other tabs keep only their icons. */}
                <span className={current === t.view ? "" : "max-md:sr-only"}>{t.text}</span>
              </Link>
            ))}
          </div>
        </nav>
        <div className="flex min-w-0 items-center justify-end">
          <SearchButton onOpen={openSearch} className="h-9 shrink-0 !border-white/15 !bg-white/8 !text-nav-fg/85 hover:!border-white/35 hover:!text-nav-fg md:w-72 [&_kbd]:!border-white/20 [&_kbd]:!bg-transparent [&_kbd]:!text-nav-fg/70" />
        </div>
      </header>
      {!onSearch && (
        <SearchModal
          open={open}
          onClose={() => setOpen(false)}
          items={data?.items ?? []}
          chapters={data?.chapters ?? []}
          onPick={(it) => it.href && go(it.href)}
          onChapter={(id) => {
            const c = data?.chapters.find((x) => x.id === id);
            if (c) go(c.href);
          }}
          placeholder={data ? "Find a person, a war or a chapter" : "Loading the names…"}
        />
      )}
    </>
  );
}
