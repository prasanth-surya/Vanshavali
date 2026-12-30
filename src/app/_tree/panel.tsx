"use client";

import { ArrowRight, Baby, Crown, Heart, Lightbulb, Swords, Users, X } from "lucide-react";
import Link from "next/link";
import { consortWord, type Ref, type TreeNode } from "@/lib/tree/tree";
import { idToSlug } from "@/lib/graph/queries";
import { Portrait } from "@/components/portrait";
import { roleLabel } from "./nodes";
import { ordinal } from "@/components/history-ui";

// Panel is the chosen person's story: who they were, their family, and
// the wars they fought. Family names move the tree; war names open the
// wars page on that war.
export function Panel({ node, onClose, onJump, closing = false, onClosed }: { node: TreeNode; onClose: () => void; onJump: (id: string) => void; closing?: boolean; onClosed?: () => void }) {
  const section = (title: string, Icon: typeof Users, items: Ref[], act: ((id: string) => void) | null, href?: (id: string) => string) =>
    items.length > 0 && (
      <section>
        <h3 className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-muted uppercase">
          <Icon className="size-3.5" aria-hidden="true" />
          {title}
        </h3>
        <ul className="mt-1.5 grid gap-1">
          {items.map((r) => (
            <li key={r.id}>
              {href ? (
                <Link href={href(r.id)} className="flex w-full items-baseline justify-between gap-3 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-fg/6">
                  <span className="font-medium">{r.name}</span>
                  {r.note && <span className="shrink-0 text-xs text-muted tabular-nums">{r.note}</span>}
                </Link>
              ) : (
                <button type="button" onClick={() => act?.(r.id)} className="flex w-full items-baseline justify-between gap-3 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-fg/6">
                  <span className="font-medium">{r.name}</span>
                  {r.note && <span className="shrink-0 text-xs text-muted tabular-nums">{r.note}</span>}
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>
    );

  return (
    <aside
      aria-label="Details"
      onAnimationEnd={() => closing && onClosed?.()}
      className={`${closing ? "side-out" : "side-in"} absolute inset-x-0 bottom-0 z-10 max-h-[58dvh] overflow-y-auto rounded-t-2xl border border-border bg-card p-5 shadow-[0_16px_48px_-20px_rgb(0_0_0/0.5)] md:inset-x-auto md:top-3 md:right-3 md:bottom-3 md:w-88 md:max-h-none md:rounded-2xl`}
    >
      <div className="flex items-start justify-between gap-3">
        <Portrait src={node.portrait} name={node.name} role={node.role} size={64} className="mt-0.5" />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-accent">
            {node.role === "emperor" && <Crown className="size-3.5" aria-hidden="true" />}
            {node.role === "emperor" ? `${node.order ? `${ordinal(node.order)} ` : ""}${node.rankWord ?? "Emperor"}` : node.role === "consort" ? (node.roleWord ?? consortWord(node.rankWord)) : (node.role === "person" && node.roleWord) || roleLabel[node.role]}
          </p>
          <h2 className="mt-0.5 text-xl leading-snug font-semibold tracking-tight">{node.name}</h2>
          {node.epithet && <p className="text-sm font-medium text-fg/80 italic">{node.epithet}</p>}
          <p className="mt-1 text-sm text-muted tabular-nums">Lived {node.lived}</p>
          {node.ruled && <p className="text-sm font-medium tabular-nums">{node.ruled}</p>}
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="-mt-1 -mr-2 grid size-9 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-fg/8 hover:text-fg">
          <X className="size-5" aria-hidden="true" />
        </button>
      </div>
      {node.hook && (
        <p className="mt-4 flex gap-2.5 rounded-xl bg-accent/10 px-3.5 py-3 text-sm leading-relaxed">
          <Lightbulb className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
          <span>
            <span className="font-semibold text-accent">Remember: </span>
            {node.hook}
          </span>
        </p>
      )}
      <div className="mt-5 space-y-4 text-sm">
        {section("Parents", Users, node.parents, onJump)}
        {section("Married to", Heart, node.spouses, onJump)}
        {section("Children", Baby, node.children, onJump)}
        {section("Wars", Swords, node.battles, null, (id) => `/wars#${idToSlug(id)}`)}
      </div>
      {node.notes && <p className="mt-4 text-xs text-muted">{node.notes}</p>}
      <Link href={node.href} className="mt-6 inline-flex h-10 items-center gap-2 rounded-xl bg-fg px-4 text-sm font-medium text-bg transition-colors hover:bg-fg/85">
        See the full page
        <ArrowRight className="size-4" aria-hidden="true" />
      </Link>
    </aside>
  );
}
