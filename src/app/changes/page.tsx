import { History } from "lucide-react";
import type { Metadata } from "next";
import { Navbar } from "@/components/navbar";
import changes from "../../../data/changes.json";

export const metadata: Metadata = {
  title: "What changed",
  description: "What is new on Vanshavali, newest first.",
};

// What changed, newest first, read from data/changes.json.
export default function ChangesPage() {
  const list = changes as { date: string; title: string; items: string[] }[];
  const when = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  return (
    <>
    <Navbar current="people" />
    <main className="mx-auto w-full max-w-2xl px-5 py-6 md:py-10">
      <header className="rounded-2xl border border-border bg-card p-4 shadow-[0_8px_24px_-12px_rgb(0_0_0/0.4)] sm:p-5">
        <p className="text-xs text-muted">Vanshavali · the history of India</p>
        <h1 className="mt-0.5 flex items-center gap-2 text-lg font-semibold tracking-tight">
          <History className="size-5 text-accent" aria-hidden="true" />
          What changed
        </h1>
      </header>
      <ol className="mt-4 grid gap-4">
        {list.map((c) => (
          <li key={c.date} className="rounded-2xl border border-border bg-card p-4 sm:p-5">
            <p className="text-[11px] font-bold tracking-wider text-muted uppercase tabular-nums">{when(c.date)}</p>
            <h2 className="mt-1 text-lg font-bold tracking-tight">{c.title}</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-[14px] leading-snug text-fg/85">
              {c.items.map((it) => (
                <li key={it}>{it}</li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </main>
    </>
  );
}
