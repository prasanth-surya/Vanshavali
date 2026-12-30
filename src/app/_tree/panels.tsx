"use client";

import { ArrowRight, CalendarDays, X } from "lucide-react";
import Link from "next/link";
import { Fragment } from "react";
import { Portrait } from "@/components/portrait";
import { consortWord, type TreeNode } from "@/lib/tree/tree";
import type { EventCard as EventCardData } from "@/lib/tree/world";
import { roleLabel } from "./nodes";
import { asset } from "@/lib/base";

// EventPanel is the side panel for a card on a lane: what happened, when,
// and the way to its page.
export function EventPanel({ card, chapter, onClose, closing = false, onClosed }: { card: EventCardData; chapter?: string; onClose: () => void; closing?: boolean; onClosed?: () => void }) {
  return (
    <aside
      aria-label="Details"
      onAnimationEnd={() => closing && onClosed?.()}
      className={`${closing ? "side-out" : "side-in"} absolute inset-x-0 bottom-0 z-10 max-h-[58dvh] overflow-y-auto rounded-t-2xl border border-border bg-card p-5 shadow-[0_16px_48px_-20px_rgb(0_0_0/0.5)] md:inset-x-auto md:top-3 md:right-3 md:bottom-3 md:w-88 md:max-h-none md:rounded-2xl`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          {chapter && <p className="text-xs font-semibold text-accent">{chapter}</p>}
          <h2 className="mt-0.5 text-xl leading-snug font-semibold tracking-tight">{card.name}</h2>
          <p className="mt-1 text-sm font-medium tabular-nums">{card.when}</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="-mt-1 -mr-2 grid size-9 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-fg/8 hover:text-fg">
          <X className="size-5" aria-hidden="true" />
        </button>
      </div>
      {card.image && (
        <div className="mt-4 overflow-hidden rounded-2xl border border-border bg-fg/5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={asset(card.image)} alt={card.name} className="max-h-64 w-full object-contain" />
        </div>
      )}
      <p className="mt-4 text-sm leading-relaxed">{card.summary}</p>
      {card.outcome && (
        <p className="mt-3 rounded-xl bg-bad/8 px-3.5 py-3 text-sm leading-relaxed">
          <span className="font-semibold text-bad">Result: </span>
          {card.outcome}
        </p>
      )}
      <Link href={card.href} className="mt-6 inline-flex h-10 items-center gap-2 rounded-xl bg-fg px-4 text-sm font-medium text-bg transition-colors hover:bg-fg/85">
        See the full page
        <ArrowRight className="size-4" aria-hidden="true" />
      </Link>
    </aside>
  );
}

// HoverCard adds what the card itself does not show: the exact dates, the
// one line to remember, and who the person's family and wars were.
const consortWordOf = (node: TreeNode) => consortWord(node.rankWord, node.gender);
export function HoverCard({ node }: { node: TreeNode }) {
  const names = (refs: { name: string }[], max = 3) => (refs.length <= max ? refs.map((r) => r.name).join(", ") : `${refs.slice(0, max).map((r) => r.name).join(", ")} +${refs.length - max} more`);
  const dates: [string, string][] = [];
  if (node.born) dates.push(["Born", node.born]);
  for (const r of node.reigns ?? []) dates.push(["Became ruler", r.from], r.to === node.died ? ["Died while ruling", r.to] : ["Stopped ruling", r.to]);
  if (node.died && !dates.some(([, v]) => v === node.died)) dates.push(["Died", node.died]);
  const family: [string, string][] = [];
  if (node.parents.length) family.push([node.parents.length === 1 ? "Parent" : "Parents", names(node.parents)]);
  if (node.spouses.length) family.push(["Married", names(node.spouses)]);
  if (node.children.length) family.push([`${node.children.length} ${node.children.length === 1 ? "child" : "children"}`, names(node.children)]);
  if (node.battles.length) family.push([`${node.battles.length} ${node.battles.length === 1 ? "war" : "wars"}`, names(node.battles.map((b) => ({ name: b.note ? `${b.name.replace(/^(Battle|Siege) of /, "")} (${b.note.match(/\d{4}/)?.[0] ?? b.note})` : b.name })))]);
  return (
    <div role="status" className="card-in pointer-events-none flex h-[21rem] w-[22rem] flex-col overflow-hidden rounded-2xl bg-peek text-peek-fg shadow-[0_18px_48px_-16px_rgb(0_0_0/0.6)]">
      <p className="flex items-center gap-3 px-4 pt-3 pb-2.5">
        <Portrait src={node.portrait} name={node.name} role={node.role} size={40} className="ring-peek-fg/30" />
        <span className="min-w-0">
          <span className="block text-[10px] font-bold tracking-wider text-peek-fg/60 uppercase">{node.role === "emperor" ? (node.rankWord ?? "Emperor") : node.role === "consort" ? (node.roleWord ?? consortWordOf(node)) : (node.role === "person" && node.roleWord) || roleLabel[node.role]}</span>
          <span className="block truncate text-[15px] font-bold">{node.name}</span>
        </span>
      </p>
      {node.hook ? (
        <div className="bg-accent px-4 py-2.5 text-bg">
          <p className="text-[10px] font-bold tracking-wider uppercase opacity-80">Remember</p>
          <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug font-semibold">{node.hook}</p>
        </div>
      ) : (
        <div className="bg-peek-fg/10 px-4 py-2.5">
          <p className="text-[10px] font-bold tracking-wider text-peek-fg/60 uppercase">Lived</p>
          <p className="mt-0.5 text-[13px] font-semibold tabular-nums">{node.lived}</p>
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-hidden">
        {dates.length > 0 && (
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 px-4 py-2.5 text-[12.5px]">
            {dates.slice(0, 4).map(([k, v]) => (
              <Fragment key={k + v}>
                <dt className="flex items-center gap-1.5 text-peek-fg/60">
                  <CalendarDays className="size-3.5" aria-hidden="true" />
                  {k}
                </dt>
                <dd className="font-semibold tabular-nums">{v}</dd>
              </Fragment>
            ))}
          </dl>
        )}
        {family.length > 0 && (
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 border-t border-peek-fg/15 px-4 py-2.5 text-[12.5px]">
            {family.map(([k, v]) => (
              <Fragment key={k}>
                <dt className="text-peek-fg/60">{k}</dt>
                <dd className="line-clamp-2 leading-snug">{v}</dd>
              </Fragment>
            ))}
          </dl>
        )}
      </div>
      <p className="border-t border-peek-fg/15 px-4 py-1.5 text-[11px] text-peek-fg/60">Click the card to see more</p>
    </div>
  );
}

