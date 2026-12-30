import { Crown, Flag, Swords } from "lucide-react";
import { PrinceCoronet, PrincessLotus, QueenCrown, type RoleIcon } from "@/components/royal-icons";
import { Tip } from "@/components/tooltip";

// Shared pieces for the person and war pages: role badges, stat tiles
// and the reign bar. Server-safe.

export type Role = "emperor" | "consort" | "prince" | "princess" | "person";
export const roleLabel: Record<Role, string> = { emperor: "Emperor", consort: "Empress", prince: "Prince", princess: "Princess", person: "Family" };
// The same role pigments as the tree cards (tokens in globals.css).
export const roleTone: Record<Role, string> = {
  emperor: "text-emperor-ink bg-emperor-bg border border-emperor-line",
  consort: "text-consort-ink bg-consort-bg border border-consort-line",
  prince: "text-prince-ink bg-prince-bg border border-prince-line",
  princess: "text-princess-ink bg-princess-bg border border-princess-line",
  person: "text-person-ink bg-person-bg border border-person-line",
};
export const roleIcon: Record<Role, RoleIcon | null> = { emperor: Crown, consort: QueenCrown, prince: PrinceCoronet, princess: PrincessLotus, person: null };

export const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;

export function RoleBadge({ role, text }: { role: Role; text?: string }) {
  // A commander outside the family carries a flag.
  const Icon = role === "person" && text === "Commander" ? Flag : roleIcon[role];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold tracking-wider uppercase ${roleTone[role]}`}>
      {Icon && <Icon className="size-3.5" aria-hidden="true" />}
      {text ?? roleLabel[role]}
    </span>
  );
}

export function StatTile({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card px-4 py-3">
      <p className="text-2xl font-bold tracking-tight tabular-nums">{value}</p>
      <p className="mt-0.5 text-xs font-medium text-muted">{label}</p>
    </div>
  );
}

// ReignBar shows a life and a reign on the dynasty's own span of years.
const yearLabel = (y: number) => (y < 0 ? `${-y} BCE` : `${y}`);
export function ReignBar({ from, to, life, reign }: { from: number; to: number; life?: [number, number]; reign?: [number, number] }) {
  const pct = (y: number) => `${Math.min(100, Math.max(0, ((y - from) / (to - from || 1)) * 100))}%`;
  const span = (r: [number, number]) => ({ left: pct(r[0]), width: `calc(${pct(r[1])} - ${pct(r[0])})` });
  return (
    <div className="rounded-2xl border border-border bg-card px-4 py-3">
      <div className="relative h-3 rounded-full bg-fg/8">
        {life && (
          <Tip content={`Lived ${yearLabel(life[0])} – ${yearLabel(life[1])}`}>
            <div className="absolute inset-y-0 rounded-full bg-fg/25" style={span(life)} />
          </Tip>
        )}
        {reign && (
          <Tip content={`Ruled ${yearLabel(reign[0])} – ${yearLabel(reign[1])}`}>
            <div className="absolute inset-y-0 rounded-full bg-accent" style={span(reign)} />
          </Tip>
        )}
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] text-muted tabular-nums">
        <span>{yearLabel(from)}</span>
        <span className="flex items-center gap-3">
          {life && (
            <span className="inline-flex items-center gap-1">
              <span className="inline-block h-1.5 w-4 rounded-full bg-fg/25" /> lived
            </span>
          )}
          {reign && (
            <span className="inline-flex items-center gap-1">
              <span className="inline-block h-1.5 w-4 rounded-full bg-accent" /> ruled
            </span>
          )}
        </span>
        <span>{yearLabel(to)}</span>
      </div>
    </div>
  );
}


export function BattleIcon({ className = "size-5" }: { className?: string }) {
  return <Swords className={className} aria-hidden="true" />;
}
