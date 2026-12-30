import { ListTree } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Navbar } from "@/components/navbar";
import { getGraph } from "@/lib/graph";
import { idToSlug } from "@/lib/graph/queries";
import { rankOf } from "@/lib/tree/tour";
import { worldOf } from "@/lib/tree/world";

export const metadata: Metadata = {
  title: "The whole story as text",
  description: "Every chapter of Indian history as plain text: the rulers in order with their years, the wars they fought, and the line to remember each by.",
};

// The canvas as a page of text: every chapter, its rulers in order, the
// rest of the family, the wars. For screen readers, for printing, for
// search engines, and for anyone who wants the list rather than the map.
export default function TextPage() {
  const world = worldOf(getGraph());
  const byYear = (a: { year?: number }, b: { year?: number }) => (a.year ?? 9999) - (b.year ?? 9999);
  return (
    <>
    <Navbar current="people" />
    <main className="mx-auto w-full max-w-3xl px-5 py-6 md:py-10">
      <header className="rounded-2xl border border-border bg-card p-4 shadow-[0_8px_24px_-12px_rgb(0_0_0/0.4)] sm:p-5">
        <p className="text-xs text-muted">Vanshavali · the history of India</p>
        <h1 className="mt-0.5 flex items-center gap-2 text-lg font-semibold tracking-tight">
          <ListTree className="size-5 text-accent" aria-hidden="true" />
          The whole story as text
        </h1>
        <p className="mt-3 text-[13px] text-muted">
          Everything on the canvas, as a list: {world.chapters.length} chapters, {world.people.length} people, {world.battles.length} wars. Each name opens its page.
        </p>
        <nav aria-label="Chapters" className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[13px]">
          {world.chapters.map((c) => (
            <a key={c.id} href={`#${idToSlug(c.id)}`} className="text-accent underline-offset-4 hover:underline">
              {c.title}
            </a>
          ))}
        </nav>
      </header>

      {world.chapters.map((c) => {
        const people = [...c.trees.flatMap((t) => t.nodes), ...c.lists.flatMap((l) => l.members)];
        const rulers = people.filter((n) => n.role === "emperor").sort(byYear);
        const others = people.filter((n) => n.role !== "emperor").sort(byYear);
        const wars = world.battles.filter((b) => people.some((n) => n.battles.some((x) => x.id === b.id)));
        return (
          <section key={c.id} id={idToSlug(c.id)} className="mt-8 scroll-mt-4">
            <h2 className="text-2xl font-bold tracking-tight text-balance">
              {c.title} <span className="text-base font-semibold text-muted tabular-nums">{c.years}</span>
            </h2>
            <p className="mt-2 text-[15px] leading-relaxed text-fg/85">{c.hook}</p>
            {rulers.length > 0 && (
              <>
                <h3 className="mt-5 text-[11px] font-bold tracking-wider text-muted uppercase">Rulers, in order</h3>
                <ol className="mt-1.5 divide-y divide-border/60">
                  {rulers.map((n) => (
                    <li key={n.id} className="py-2">
                      <Link href={n.href} className="font-semibold underline-offset-4 hover:underline">
                        {n.name}
                      </Link>
                      <span className="text-[13px] text-muted">
                        {" "}
                        · {rankOf(n)}
                        {n.ruled ? ` · ${n.ruled.replace(/^Ruled\s+/, "ruled ")}` : n.lived ? ` · ${n.lived}` : ""}
                      </span>
                      {n.hook && <p className="mt-0.5 text-[14px] leading-snug text-fg/80">{n.hook}</p>}
                    </li>
                  ))}
                </ol>
              </>
            )}
            {others.length > 0 && (
              <>
                <h3 className="mt-5 text-[11px] font-bold tracking-wider text-muted uppercase">Family and others</h3>
                <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[14px]">
                  {others.map((n) => (
                    <li key={n.id}>
                      <Link href={n.href} className="underline-offset-4 hover:underline">
                        {n.name}
                      </Link>
                      <span className="text-muted"> ({rankOf(n)}{n.lived ? `, ${n.lived}` : ""})</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {wars.length > 0 && (
              <>
                <h3 className="mt-5 text-[11px] font-bold tracking-wider text-muted uppercase">Wars</h3>
                <ul className="mt-1.5 divide-y divide-border/60">
                  {wars.map((b) => (
                    <li key={b.id} className="py-2 text-[14px]">
                      <Link href={b.href} className="font-semibold underline-offset-4 hover:underline">
                        {b.name}
                      </Link>
                      <span className="text-muted tabular-nums"> · {b.date}</span>
                      {b.outcome && <span className="text-fg/80"> · {b.outcome}</span>}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        );
      })}
    </main>
    </>
  );
}
