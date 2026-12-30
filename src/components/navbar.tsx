"use client";

import { ArrowLeftRight, Crown, GraduationCap, History, ListTree, MapPin, Menu, Swords, Users } from "lucide-react";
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
      <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-border bg-card/92 px-3 backdrop-blur-md" style={{ height: NAV_H }}>
        {onMenu && (
          <button type="button" onClick={onMenu} aria-label="Menu" aria-expanded={menuOpen} className="grid size-9 shrink-0 place-items-center rounded-xl transition-colors hover:bg-fg/8">
            <Menu className="size-5" aria-hidden="true" />
          </button>
        )}
        <Link href="/" className="flex shrink-0 items-center gap-1.5 rounded-lg pr-1 text-[15px] font-semibold tracking-tight">
          <Crown className="size-4.5 text-accent" aria-hidden="true" />
          <span className="max-[400px]:sr-only">Vanshavali</span>
        </Link>
        <nav aria-label="View" className="@container flex min-w-0 flex-1 items-center">
          <div className="flex h-9 min-w-0 rounded-xl border border-border bg-bg p-0.5 text-[12.5px]">
            {tabs.map((t) => (
              <Link key={t.view} href={t.href} aria-current={current === t.view ? "page" : undefined} className={`inline-flex min-w-0 items-center justify-center gap-1.5 rounded-lg px-2 font-semibold transition-colors sm:px-2.5 ${current === t.view ? "bg-fg text-bg shadow-sm" : "text-muted hover:text-fg"}`}>
                <t.icon className="size-3.5 shrink-0" aria-hidden="true" />
                <span className={current === t.view ? "" : "@max-[34rem]:sr-only"}>{t.text}</span>
              </Link>
            ))}
          </div>
          <div className="ml-3 hidden items-center gap-3 text-[12.5px] font-medium text-muted lg:flex">
            <Link href="/text" className="inline-flex items-center gap-1 hover:text-fg">
              <ListTree className="size-3.5" aria-hidden="true" />
              Text version
            </Link>
            <Link href="/changes" className="inline-flex items-center gap-1 hover:text-fg">
              <History className="size-3.5" aria-hidden="true" />
              What changed
            </Link>
          </div>
        </nav>
        <SearchButton onOpen={openSearch} className="h-9 shrink-0" />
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
