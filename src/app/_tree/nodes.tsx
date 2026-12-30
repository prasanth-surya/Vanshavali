"use client";

import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import { Crown, GraduationCap, Swords, UserRound, Users } from "lucide-react";
import Link from "next/link";
import { PrinceCoronet, PrincessLotus, QueenCrown, type RoleIcon } from "@/components/royal-icons";
import { useContext, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { QuietContext, ShowAllContext } from "./quiet";
import { type Role, type TreeNode, consortWord } from "@/lib/tree/tree";
import { Portrait } from "@/components/portrait";
import { Tip } from "@/components/tooltip";

// Contextual zoom: far out a card shows only the name, big; close in it
// shows the role, the years and the battles.
export type Detail = "world" | "compact" | "full";
export type PersonCardNode = Node<TreeNode & { detail: Detail }, "person">;

export const roleLabel: Record<Role, string> = { emperor: "Emperor", consort: "Empress", prince: "Prince", princess: "Princess", person: "Family" };
// King's crown, queen's crown, coronet, tiara: one piece of royal headgear
// per role. Crossed swords are kept for wars; a commander gets a flag.
const roleIcon: Record<Role, RoleIcon | null> = { emperor: Crown, consort: QueenCrown, prince: PrinceCoronet, princess: PrincessLotus, person: null };
import { roleTone } from "@/lib/tree/tones";
const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
const hide = "!h-px !w-px !min-h-0 !min-w-0 !border-0 !opacity-0";

// connector: in the famous-only tree, someone kept only to join two famous
// people; the card is drawn quieter, with a dashed line.
function Frame({ role, selected, connector, w, h, children }: { role: Role; selected?: boolean; connector?: boolean; w: number; h: number; children: React.ReactNode }) {
  return (
    <div
      className={`card-in relative flex flex-col justify-center gap-0.5 rounded-2xl border px-4 py-2.5 shadow-[0_1px_2px_rgb(0_0_0/0.05),0_10px_24px_-18px_rgb(0_0_0/0.35),inset_0_1px_0_rgb(255_255_255/0.55)] transition-[box-shadow,transform] duration-200 hover:-translate-y-px hover:shadow-[0_14px_30px_-16px_rgb(0_0_0/0.4),inset_0_1px_0_rgb(255_255_255/0.55)] dark:shadow-[0_1px_2px_rgb(0_0_0/0.3),0_10px_24px_-18px_rgb(0_0_0/0.7)] ${roleTone[role].card} ${
        role === "emperor" ? "border-[1.5px]" : ""
      } ${connector ? "border-dashed opacity-85" : ""} ${selected ? "!border-accent ring-3 ring-accent/30" : ""}`}
      style={{ width: w, height: h }}
    >
      {children}
    </div>
  );
}

function RoleLine({ role, label, right, icon }: { role: Role; label: string; right?: React.ReactNode; icon?: RoleIcon }) {
  const Icon = icon ?? roleIcon[role];
  return (
    <div className={`flex items-center gap-1.5 text-[11px] font-bold tracking-[0.08em] uppercase ${roleTone[role].ink}`}>
      {Icon && <Icon className="size-3.5" aria-hidden="true" />}
      <span>{label}</span>
      {right}
    </div>
  );
}

// A chip under the name: a crown with the reign, or crossed swords with
// the number of wars. Resting on the swords lists the wars.
function Chip({ icon: Icon, tone, children, ...rest }: { icon: RoleIcon; tone: string; children: React.ReactNode } & React.HTMLAttributes<HTMLSpanElement>) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-px text-[11.5px] font-semibold tabular-nums ${tone}`} {...rest}>
      <Icon className="size-3.5" aria-hidden="true" />
      {children}
    </span>
  );
}

// The chip opens the wars page on this person's wars; resting on it lists them.
function Wars({ battles, who }: { battles: TreeNode["battles"]; who: string }) {
  // The list is drawn on the page itself, not inside the card, so it keeps
  // a readable size at any zoom, is never hidden behind a neighbouring
  // card, and does not go dim with a faded card.
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  const chip = useRef<HTMLSpanElement>(null);
  const quiet = useContext(QuietContext);
  const show = (on: boolean) => {
    const r = chip.current?.getBoundingClientRect();
    setAt(on && r ? { x: Math.min(r.left, window.innerWidth - 352), y: r.bottom + 6 } : null);
    quiet(on);
  };
  return (
    <span ref={chip} className="relative" onMouseEnter={() => show(true)} onMouseLeave={() => show(false)} onFocus={() => show(true)} onBlur={() => show(false)}>
      <Link href={`/wars?who=${who}`} className="inline-flex items-center gap-1 rounded-full border border-bad/35 bg-card/70 px-2 py-px text-[11.5px] font-semibold text-bad tabular-nums hover:bg-bad/10" aria-describedby={at ? "wars" : undefined}>
        <Swords className="size-3.5" aria-hidden="true" />
        {battles.length} {battles.length === 1 ? "war" : "wars"}
      </Link>
      {at &&
        createPortal(
          <div id="wars" role="tooltip" style={{ left: at.x, top: at.y }} className="card-in pointer-events-none fixed z-[60] w-84 rounded-xl border border-border bg-card p-3 text-left shadow-[0_12px_32px_-14px_rgb(0_0_0/0.5)]">
            <p className="text-[10px] font-bold tracking-wider text-bad uppercase">Fought {battles.length === 1 ? "one war" : `${battles.length} wars`}</p>
            <ol className="mt-1.5 grid gap-2">
              {battles.map((b) => (
                <li key={b.id} className="text-[12px] leading-snug">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="font-bold">{b.name}</span>
                    <span className="shrink-0 text-right text-[11px] text-muted tabular-nums">{b.when}</span>
                  </span>
                  {b.against && <span className="block">against {b.against}</span>}
                  {b.outcome && <span className="block text-muted">{b.outcome}</span>}
                </li>
              ))}
            </ol>
          </div>,
          document.body,
        )}
    </span>
  );
}

// "+3 more children": the famous-only tree left them out; the chip brings
// everyone back, centred on this card.
function More({ id, kids, spouses, gender }: { id: string; kids?: number; spouses?: number; gender?: "m" | "f" }) {
  const showAll = useContext(ShowAllContext);
  const spouseWord = (n: number) => (gender === "m" ? (n === 1 ? "wife" : "wives") : gender === "f" ? (n === 1 ? "husband" : "husbands") : n === 1 ? "spouse" : "spouses");
  const parts = [kids ? `+${kids} more ${kids === 1 ? "child" : "children"}` : "", spouses ? `+${spouses} ${spouseWord(spouses)}` : ""].filter(Boolean);
  if (!parts.length) return null;
  return (
    <Tip content="Show everyone in this family">
    <button type="button" onClick={(e) => { e.stopPropagation(); showAll(id); }} className="inline-flex items-center gap-1 rounded-full border border-dashed border-fg/30 bg-card/70 px-2 py-px text-[11.5px] font-semibold text-fg/75 tabular-nums transition-colors hover:border-fg/60 hover:text-fg">
      <Users className="size-3.5" aria-hidden="true" />
      {parts.join(" · ")}
    </button>
    </Tip>
  );
}

export function PersonCard({ data, selected }: NodeProps<PersonCardNode>) {
  const compact = data.detail !== "full";
  const emperor = data.role === "emperor";
  const Icon = roleIcon[data.role];
  const label = emperor ? `${data.order ? `${ordinal(data.order)} ` : ""}${data.rankWord ?? "Emperor"}` : data.role === "consort" ? (data.roleWord ?? consortWord(data.rankWord)) : (data.role === "person" && data.roleWord) || roleLabel[data.role];
  return (
    <Frame role={data.role} selected={selected} connector={data.connector} w={data.w} h={data.h}>
      <Handle type="target" position={Position.Top} className={hide} />
      <Handle type="target" position={Position.Left} id="l" className={hide} />
      {/* A spouse or a far-off parent to the right joins here. */}
      <Handle type="target" position={Position.Right} id="rt" className={hide} />
      {compact ? (
        <p className={`truncate font-bold leading-tight ${emperor ? "text-[26px]" : "text-[22px]"}`}>
          {Icon && <Icon className={`mr-1.5 inline size-5 align-[-3px] ${roleTone[data.role].ink}`} aria-hidden="true" />}
          {data.name}
        </p>
      ) : (
        <div className="flex h-full flex-col justify-between">
          <div className="flex items-center gap-3.5">
            <Portrait src={data.portrait} name={data.name} role={data.role} size={emperor ? 64 : 56} className={`ml-0.5 ${roleTone[data.role].ring}`} />
            <div className="min-w-0 flex-1">
              <RoleLine role={data.role} label={label} icon={data.role === "person" && data.roleWord ? UserRound : undefined} />
              <p className={`flex items-baseline gap-2 font-bold leading-tight tracking-tight ${emperor ? "text-[19px]" : "text-[15px]"}`}>
                <span className="truncate">{data.name}</span>
              </p>
              {data.epithet && emperor && <p className="truncate text-[12px] font-medium text-fg/75 italic">{data.epithet}</p>}
              <p className={`text-[13px] font-semibold tabular-nums ${roleTone[data.role].soft}`}>{data.lived}</p>
            </div>
          </div>
          {(data.ruled || data.battles.length > 0 || data.hiddenKids || data.hiddenSpouses || data.gk) && (
            <div className="flex flex-wrap items-center gap-1.5">
              {data.ruled && (
                <Chip icon={Crown} tone={roleTone[data.role].chip}>
                  {data.ruled}
                </Chip>
              )}
              {data.battles.length > 0 && <Wars battles={data.battles} who={data.id} />}
              <More id={data.id} kids={data.hiddenKids} spouses={data.hiddenSpouses} gender={data.gender} />
              {data.gk && (
                <Tip content="Asked in exams and quizzes, though today's school books leave them out">
                  <Chip icon={GraduationCap} tone="border-accent/40 bg-accent/8 text-accent">
                    GK
                  </Chip>
                </Tip>
              )}
            </div>
          )}
        </div>
      )}
      <Handle type="source" position={Position.Bottom} className={hide} />
      <Handle type="source" position={Position.Right} id="r" className={hide} />
      <Handle type="source" position={Position.Left} id="ls" className={hide} />
    </Frame>
  );
}
