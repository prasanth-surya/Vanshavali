import Link from "next/link";
import { LAND, MAP, toXY } from "@/lib/map/south-asia";

export type Pin = { lat: number; lon: number; label: string; href?: string; big?: boolean; war?: boolean; note?: string };

// A small map of the subcontinent with pins on it. Plain SVG, no tiles,
// no scripts: the outlines are built in, so it works offline and never
// phones home. Pins with a href are links.
export function MiniMap({ pins, className = "", frame = true, zoom = false }: { pins: Pin[]; className?: string; frame?: boolean; zoom?: boolean }) {
  // Zoomed: a wide window around the pins, so one battlefield is not a
  // speck on the whole subcontinent.
  let box = [0, 0, MAP.w, MAP.h];
  if (zoom && pins.length) {
    const xy = pins.map((p) => toXY(p.lon, p.lat));
    const cx = xy.reduce((s, q) => s + q[0], 0) / xy.length;
    const cy = xy.reduce((s, q) => s + q[1], 0) / xy.length;
    const w = Math.max(520, ...xy.map((q) => Math.abs(q[0] - cx) * 2 + 160));
    const h = w * 0.5;
    box = [Math.max(0, Math.min(MAP.w - w, cx - w / 2)), Math.max(0, Math.min(MAP.h - h, cy - h / 2)), w, h];
  }
  const scale = box[2] / MAP.w;
  return (
    <svg viewBox={box.join(" ")} className={`block h-auto w-full ${className}`} role="img" aria-label={pins.length === 1 ? `Map: ${pins[0].label}` : `Map of ${pins.length} places`}>
      {frame && <rect width={MAP.w} height={MAP.h} rx={24} className="fill-[color-mix(in_oklch,var(--accent)_6%,var(--card))]" />}
      <g className="fill-[color-mix(in_oklch,var(--fg)_7%,var(--card))] stroke-[color-mix(in_oklch,var(--fg)_28%,transparent)]" strokeWidth={1.2} strokeLinejoin="round">
        {Object.entries(LAND).map(([name, d]) => (
          <path key={name} d={d} />
        ))}
      </g>
      {pins.map((p, i) => {
        const [x, y] = toXY(p.lon, p.lat);
        const r = (p.big ? 11 : 7) * (zoom ? Math.max(0.5, scale) : 1);
        const dot = (
          <g className={p.war ? "text-bad" : "text-accent"}>
            <circle cx={x} cy={y} r={r + 5} className="fill-current opacity-20" />
            <circle cx={x} cy={y} r={r} className="fill-current stroke-card" strokeWidth={2.5} />
            {pins.length === 1 && (
              <text x={x} y={y - r - 8 * scale} textAnchor="middle" className="fill-fg font-bold" style={{ fontSize: 28 * scale, paintOrder: "stroke", stroke: "var(--card)", strokeWidth: 6 * scale, strokeLinejoin: "round" }}>
                {p.label}
              </text>
            )}
            <title>{p.note ? `${p.label} · ${p.note}` : p.label}</title>
          </g>
        );
        return p.href ? (
          <Link key={`${p.label}-${i}`} href={p.href} className="cursor-pointer [&:hover_circle]:opacity-60">
            {dot}
          </Link>
        ) : (
          <g key={`${p.label}-${i}`}>{dot}</g>
        );
      })}
    </svg>
  );
}
