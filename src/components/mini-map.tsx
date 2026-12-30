import Link from "next/link";
import { Tip } from "@/components/tooltip";
import { LAND, MAP, toXY } from "@/lib/map/south-asia";

// kind, when, place and detail fill the card that appears when the pointer rests on the pin.
export type Pin = { lat: number; lon: number; label: string; href?: string; big?: boolean; war?: boolean; kind?: string; when?: string; place?: string; detail?: string; lines?: string[]; count?: number; onClick?: () => void };

// A small map of the subcontinent with pins on it. Plain SVG, no tiles,
// no scripts: the outlines are built in, so it works offline and never
// phones home. Pins with a href are links.
export type MapBox = [number, number, number, number];
export function MiniMap({ pins, className = "", frame = true, zoom = false, box: given }: { pins: Pin[]; className?: string; frame?: boolean; zoom?: boolean; box?: MapBox }) {
  // Zoomed: a wide window around the pins, so one battlefield is not a
  // speck on the whole subcontinent. A given box (the zoomable map) wins.
  let box: number[] = given ?? [0, 0, MAP.w, MAP.h];
  if (!given && zoom && pins.length) {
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
      <g className="fill-[color-mix(in_oklch,var(--fg)_7%,var(--card))] stroke-[color-mix(in_oklch,var(--fg)_28%,transparent)]" strokeWidth={1.2 * scale} strokeLinejoin="round">
        {Object.entries(LAND).map(([name, d]) => (
          <path key={name} d={d} />
        ))}
      </g>
      {pins.map((p, i) => {
        const [x, y] = toXY(p.lon, p.lat);
        // Smaller dots on the full map, where places crowd round Delhi; bigger when zoomed to one.
        // Dots keep their size on screen whatever the window shows.
        const r = (p.count ? 11 : pins.length > 1 ? (p.big ? 8.5 : 5.5) : 11) * (given ? scale : zoom ? Math.max(0.5, scale) : 1);
        const card = (
          <>
            <p className="font-semibold">{p.label}</p>
            {(p.kind || p.when || p.place) && <p className="mt-0.5 text-bg/75">{[p.kind, p.when, p.place].filter(Boolean).join(" · ")}</p>}
            {p.detail && <p className="mt-1 text-bg/90">{p.detail}</p>}
            {p.lines && (
              <ul className="mt-1 text-bg/90">
                {p.lines.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            )}
          </>
        );
        const dot = (
          <g className={`${p.war ? "text-bad" : "text-accent"} [&:hover_circle:last-of-type]:stroke-fg`}>
            <circle cx={x} cy={y} r={r + 3.5 * (given ? scale : 1)} className="fill-current opacity-20" />
            <circle cx={x} cy={y} r={r} className="fill-current stroke-card transition-[stroke]" strokeWidth={2.5 * (given ? scale : 1)} />
            {p.count !== undefined && (
              <text x={x} y={y} dy="0.36em" textAnchor="middle" className="pointer-events-none fill-card font-bold" style={{ fontSize: 11 * (given ? scale : 1) }}>
                {p.count}
              </text>
            )}
            {pins.length === 1 && (
              <text x={x} y={y - r - 8 * scale} textAnchor="middle" className="fill-fg font-bold" style={{ fontSize: 28 * scale, paintOrder: "stroke", stroke: "var(--card)", strokeWidth: 6 * scale, strokeLinejoin: "round" }}>
                {p.label}
              </text>
            )}
            {/* Zoomed well in, every dot gets its name; the big ones first, when there is room. */}
            {given && pins.length > 1 && !p.count && (scale < 0.22 || (p.big && scale < 0.45)) && (
              <text x={x + r + 5 * scale} y={y + 4.5 * scale} className="fill-fg font-semibold" style={{ fontSize: 13 * scale, paintOrder: "stroke", stroke: "var(--card)", strokeWidth: 4 * scale, strokeLinejoin: "round" }}>
                {p.place && p.place !== p.label && !p.place.startsWith("now ") ? p.place : p.label}
              </text>
            )}
          </g>
        );
        return (
          <Tip key={`${p.label}-${i}`} content={card}>
            {p.onClick ? (
              <g role="button" tabIndex={0} aria-label={p.label} className="cursor-zoom-in" onClick={p.onClick} onKeyDown={(e) => e.key === "Enter" && p.onClick?.()}>
                {dot}
              </g>
            ) : p.href ? (
              <Link href={p.href} aria-label={p.label} className="cursor-pointer">
                {dot}
              </Link>
            ) : (
              dot
            )}
          </Tip>
        );
      })}
    </svg>
  );
}
