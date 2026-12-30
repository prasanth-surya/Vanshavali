import Link from "next/link";
import { Tip } from "@/components/tooltip";
import { MAP } from "@/lib/map/south-asia";
import { REGIONS } from "@/lib/map/regions";

// Today's states on the subcontinent outline, shaded by a count; each
// is a link to its page. highlight picks one out; compact drops the links.
export function RegionMap({ counts, highlight, compact = false }: { counts: Record<string, number>; highlight?: string; compact?: boolean }) {
  const max = Math.max(1, ...Object.values(counts));
  return (
    <svg viewBox={`0 0 ${MAP.w} ${MAP.h}`} className="block h-auto w-full" role="img" aria-label={highlight ? `Map showing ${REGIONS.find((r) => r.id === highlight)?.name ?? highlight}` : "Map of the states"}>
      <g strokeLinejoin="round">
        {REGIONS.map((r) => {
          const n = counts[r.id] ?? 0;
          const lit = highlight ? r.id === highlight : n > 0;
          const t = highlight ? 1 : Math.sqrt(n / max);
          const shape = (
            <path
              d={r.path}
              className={lit ? "stroke-card" : "stroke-[color-mix(in_oklch,var(--fg)_22%,transparent)]"}
              strokeWidth={lit ? 1.5 : 1}
              style={{ fill: lit ? `color-mix(in oklch, var(--accent) ${Math.round(18 + 62 * t)}%, var(--card))` : "color-mix(in oklch, var(--fg) 5%, var(--card))" }}
            />
          );
          if (compact || !n) return <g key={r.id}>{shape}</g>;
          return (
            <Tip key={r.id} content={`${r.name}${r.country !== "India" && r.kind !== "country" ? ` · ${r.country}` : ""} · ${n} ${n === 1 ? "event" : "events"}`}>
              <Link href={`/s/${r.id}`} aria-label={r.name} className="cursor-pointer [&:hover_path]:stroke-fg">
                {shape}
              </Link>
            </Tip>
          );
        })}
      </g>
    </svg>
  );
}
