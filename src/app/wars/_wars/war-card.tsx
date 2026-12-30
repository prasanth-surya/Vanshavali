"use client";

import { ArrowRight, Check, Flag, MapPin, Minus, Shield, X } from "lucide-react";
import Link from "next/link";
import { Portrait } from "@/components/portrait";
import { Tip } from "@/components/tooltip";
import { roleLabel } from "@/components/history-ui";
import { consortWord, type Fighter } from "@/lib/tree/tree";
import { roleTone } from "@/lib/tree/tones";
import type { WarCard as WarCardData, WarSide } from "@/lib/tree/wars";
import { ageOf, type AgeKey } from "@/lib/tree/timeline";
import type { WarPos } from "@/lib/tree/warmap";

// The story of one war, for the panel: three facts to remember, who
// fought (full names, a face each, won or lost), then what happened.
// Plain card, no washes: colour only on the age chip and the won/lost marks.
const rankOf = (f: Fighter) => (f.role === "person" ? "Commander" : f.role === "emperor" ? (f.rankWord ?? "Emperor") : f.role === "consort" ? consortWord(f.rankWord) : roleLabel[f.role]);
const yearText = (y: number) => (y < 0 ? `${-y} BCE` : `${y}`);

function Mark({ result }: { result?: WarSide["result"] }) {
  if (result === "won")
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-good px-2.5 py-1 text-[11px] font-bold tracking-wider text-bg uppercase">
        <Check className="size-3.5" aria-hidden="true" strokeWidth={3} /> Won
      </span>
    );
  if (result === "lost")
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-bad/40 px-2.5 py-1 text-[11px] font-bold tracking-wider text-bad uppercase">
        <X className="size-3.5" aria-hidden="true" strokeWidth={3} /> Lost
      </span>
    );
  if (result === "draw")
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-1 text-[11px] font-bold tracking-wider text-muted uppercase">
        <Minus className="size-3.5" aria-hidden="true" strokeWidth={3} /> Draw
      </span>
    );
  return null;
}

// One side: the label, the leader with a face and full name, the others as small faces.
function Side({ side, treeHref }: { side: WarSide; treeHref: (id: string) => string }) {
  const lead = side.people[0];
  const rest = side.people.slice(1);
  const lost = side.result === "lost";
  return (
    <div className={`flex items-start gap-3.5 py-3.5 ${lost ? "opacity-75" : ""}`}>
      {lead ? <Portrait src={lead.portrait} name={lead.name} role={lead.role} size={56} className={`mt-0.5 shrink-0 ${roleTone[lead.role].ring}`} /> : <span className="mt-0.5 grid size-14 shrink-0 place-items-center rounded-full bg-fg/6 text-muted"><Shield className="size-6" aria-hidden="true" /></span>}
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-bold tracking-wider text-muted uppercase">{side.label}</p>
        {lead ? (
          <Tip content={`See ${lead.name} in the family tree`}>
          <Link href={treeHref(lead.id)} className="group block">
            <span className="block text-[17px] leading-tight font-bold tracking-tight group-hover:underline underline-offset-4">{lead.name}</span>
            <span className={`mt-0.5 flex items-center gap-1 text-[12px] font-semibold ${roleTone[lead.role].ink}`}>
              {lead.role === "person" && <Flag className="size-3" aria-hidden="true" />}
              {rankOf(lead)}
              <span className="font-medium text-muted tabular-nums">· {lead.lived}</span>
            </span>
          </Link>
          </Tip>
        ) : (
          <p className="text-[15px] leading-tight font-semibold text-fg/80">No cards for them yet</p>
        )}
        {rest.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Also fought">
            {rest.map((f) => (
              <li key={f.id}>
                <Tip content={`${f.name} · ${rankOf(f)}`}>
                <Link href={treeHref(f.id)} className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card py-0.5 pr-2.5 pl-0.5 text-[12px] font-semibold transition-colors hover:border-fg/40">
                  <Portrait src={f.portrait} name={f.name} role={f.role} size={22} />
                  <span className="max-w-40 truncate">{f.name}</span>
                </Link>
                </Tip>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="shrink-0 pt-4">
        <Mark result={side.result} />
      </div>
    </div>
  );
}

export function WarStory({ war, year, treeHref, age }: { war: WarCardData; year: number; treeHref: (id: string) => string; age?: { key: AgeKey; label: string } }) {
  const winners = war.sides.filter((s) => s.result === "won").map((s) => s.label);
  const whoWon = winners.length ? winners.join(" and ") : war.sides.some((s) => s.result === "draw") ? "No clear winner" : "NA";
  return (
    <article className="min-w-0">
      <header>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] font-semibold text-muted">
          {age && (
            <span className="rounded-full bg-accent/12 px-2 py-px text-[11px] font-bold text-accent">{age.label}</span>
          )}
          <span>
            <span className="uppercase tracking-wider">{war.kind === "siege" ? "Siege" : "Battle"}</span>
            {war.series && `, ${war.series.n} of ${war.series.of} in ${war.series.title}`}
          </span>
        </p>
        <h2 className="mt-2 text-[26px] leading-[1.1] font-bold tracking-tight text-balance">{war.name}</h2>
      </header>

      {/* Three things to remember. */}
      <dl className="mt-4 grid grid-cols-3 gap-2">
        <div className="rounded-2xl border border-border bg-bg px-3 py-2.5">
          <dt className="text-[10.5px] font-bold tracking-wider text-muted uppercase">Year</dt>
          <dd className="mt-0.5 text-[20px] leading-none font-bold text-accent tabular-nums">{yearText(year)}</dd>
          <dd className="mt-1 truncate text-[11px] text-muted tabular-nums">{war.when}</dd>
        </div>
        <div className="rounded-2xl border border-border bg-bg px-3 py-2.5">
          <dt className="text-[10.5px] font-bold tracking-wider text-muted uppercase">Who won</dt>
          <dd className={`mt-0.5 line-clamp-2 text-[14px] leading-tight font-bold ${winners.length ? "text-good" : "text-fg"}`}>{whoWon}</dd>
        </div>
        <div className="rounded-2xl border border-border bg-bg px-3 py-2.5">
          <dt className="text-[10.5px] font-bold tracking-wider text-muted uppercase">Where</dt>
          <dd className="mt-0.5 line-clamp-2 flex items-start gap-1 text-[14px] leading-tight font-bold">
            <MapPin className="mt-0.5 size-3.5 shrink-0 text-muted" aria-hidden="true" />
            {war.place ?? "NA"}
          </dd>
        </div>
      </dl>

      <section className="mt-5">
        <h3 className="text-[11px] font-bold tracking-wider text-muted uppercase">Who fought</h3>
        <div className="mt-1 divide-y divide-border">
          {war.sides.map((s) => (
            <Side key={s.key} side={s} treeHref={treeHref} />
          ))}
        </div>
      </section>

      {war.outcome && (
        <section className="mt-4 rounded-2xl bg-accent/8 px-4 py-3">
          <h3 className="text-[11px] font-bold tracking-wider text-accent uppercase">Result</h3>
          <p className="mt-1 text-[15px] leading-snug font-semibold">{war.outcome}</p>
        </section>
      )}

      <section className="mt-5">
        <h3 className="text-[11px] font-bold tracking-wider text-muted uppercase">What happened</h3>
        <p className="mt-1.5 text-[15px] leading-relaxed">{war.summary}</p>
      </section>

      <Link href={war.href} className="mt-6 inline-flex h-10 items-center gap-2 rounded-xl bg-fg px-4 text-sm font-medium text-bg transition-colors hover:bg-fg/85">
        See the full page
        <ArrowRight className="size-4" aria-hidden="true" />
      </Link>
    </article>
  );
}

// WarPeek is the quick look while the pointer rests on a war: the year and
// place, the name, who fought and who won, and the first line of the story.
export function WarPeek({ war }: { war: WarCardData & WarPos }) {
  const [a, b] = war.sides;
  const winners = war.sides.filter((s) => s.result === "won").map((s) => s.label);
  const age = ageOf(war.year);
  return (
    <div role="status" className="card-in pointer-events-none flex h-[19rem] w-[22rem] flex-col overflow-hidden rounded-2xl bg-peek text-peek-fg shadow-[0_18px_48px_-16px_rgb(0_0_0/0.6)]">
      <div className="px-4 pt-3 pb-2.5">
        <p className="flex items-center gap-2 text-[10px] font-bold tracking-wider text-peek-fg/60 uppercase">
          <span className="rounded-full bg-accent px-1.5 py-px text-bg">{age.label}</span>
          <span className="tabular-nums">{war.when}</span>
          {war.series && <span className="normal-case">{war.series.n} of {war.series.of}</span>}
        </p>
        <p className="mt-1.5 line-clamp-2 text-[16px] leading-tight font-bold">{war.name}</p>
        {war.place && <p className="mt-0.5 truncate text-[12px] text-peek-fg/60">{war.place}</p>}
      </div>
      <div className="bg-accent px-4 py-2.5 text-bg">
        <p className="text-[10px] font-bold tracking-wider uppercase opacity-80">Who won</p>
        <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug font-semibold">{winners.length ? `${winners.join(" and ")} won` : war.sides.some((s) => s.result === "draw") ? "No clear winner" : "NA"}</p>
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 px-4 py-2.5 text-[12.5px]">
        {a && (
          <>
            <dt className="text-peek-fg/60">One side</dt>
            <dd className="truncate font-semibold">
              {a.label}
              {a.people[0] && <span className="font-normal text-peek-fg/70"> · {a.people[0].name}</span>}
            </dd>
          </>
        )}
        {b && (
          <>
            <dt className="text-peek-fg/60">Other side</dt>
            <dd className="truncate font-semibold">
              {b.label}
              {b.people[0] && <span className="font-normal text-peek-fg/70"> · {b.people[0].name}</span>}
            </dd>
          </>
        )}
      </dl>
      <p className="min-h-0 flex-1 overflow-hidden border-t border-peek-fg/15 px-4 py-2.5 text-[12.5px] leading-snug text-peek-fg/85">
        <span className="line-clamp-4">{war.summary}</span>
      </p>
      <p className="border-t border-peek-fg/15 px-4 py-1.5 text-[11px] text-peek-fg/60">Click the card to read it all</p>
    </div>
  );
}
