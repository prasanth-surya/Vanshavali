// The year axis: one scale of years running down the whole canvas, so
// people who lived at the same time sit level with each other. Recent
// centuries get more room than ancient ones, and where two cards in one
// column would land on top of each other the axis stretches locally,
// so years stay in order but the gap grows to fit the cards.

export type Gap = { from: number; to: number; px: number };
export type Tick = { year: number; y: number; label: string };
export type Axis = { y: (year: number) => number; ticks: (from: number, to: number) => Tick[]; first: number; last: number };

// Base room per year, by era: ancient history is thin, modern history dense.
const ERAS: { until: number; perYear: number }[] = [
  { until: -600, perYear: 1 },
  { until: 600, perYear: 3 },
  { until: 1500, perYear: 5 },
  { until: 2000, perYear: 9 },
];
const START = -3300;
const END = 1960;
export type Era = { until: number; perYear: number };
// The wars timeline is one or two columns of cards, so it packs the years
// tighter and stretches more where wars crowd.
export const WAR_ERAS: Era[] = [
  { until: -600, perYear: 0.6 },
  { until: 600, perYear: 1.2 },
  { until: 1500, perYear: 2.5 },
  { until: 2000, perYear: 5 },
];

export const yearLabel = (year: number) => (year < 0 ? `${-year} BCE` : year === 0 ? "1 BCE" : `${year} CE`);

// The ages a student learns: bands beside the years on the pinned rail,
// each with its own colour (tokens --age-<key> in globals.css).
export type AgeKey = "harappan" | "vedic" | "early" | "classical" | "medieval" | "sultanate" | "mughal" | "raj";
export type Age = { key: AgeKey; label: string; from: number; to: number };
const AGES: Age[] = [
  { key: "harappan", label: "Harappan cities", from: -3300, to: -1300 },
  { key: "vedic", label: "Vedic age", from: -1500, to: -600 },
  { key: "early", label: "Early kingdoms", from: -600, to: 300 },
  { key: "classical", label: "Classical age", from: 300, to: 750 },
  { key: "medieval", label: "Medieval kingdoms", from: 750, to: 1206 },
  { key: "sultanate", label: "Delhi Sultanate", from: 1206, to: 1526 },
  { key: "mughal", label: "Mughal age", from: 1526, to: 1757 },
  { key: "raj", label: "Company and the Raj", from: 1757, to: 1947 },
];
// The age a year falls in; where two overlap (Harappan and Vedic), the later one.
export const ageOf = (year: number): Age => [...AGES].reverse().find((a) => year >= a.from && year < a.to) ?? (year < AGES[0].from ? AGES[0] : AGES[AGES.length - 1]);
export type AgeBand = { key: AgeKey; label: string; y0: number; y1: number };
export const ageBands = (axis: Pick<Axis, "y">, from: number, to: number): AgeBand[] =>
  AGES.filter((a) => a.to > from && a.from < to).map((a) => ({ key: a.key, label: a.label, y0: axis.y(Math.max(a.from, from)), y1: axis.y(Math.min(a.to, to)) }));

// The axis stretches at most this much past the base scale; cards that
// still collide are nudged down inside their own tree instead.
export const MAX_STRETCH = 2.2;

export function makeAxis(gaps: Gap[], maxStretch = MAX_STRETCH, eras: Era[] = ERAS): Axis {
  // Breakpoints: era edges plus every year a gap mentions.
  const years = [...new Set([START, END, ...eras.map((e) => e.until), ...gaps.flatMap((g) => [g.from, g.to])])].filter((y) => y >= START && y <= END).sort((a, b) => a - b);
  const perYear = (y: number) => eras.find((e) => y < e.until)?.perYear ?? eras[eras.length - 1].perYear;
  // Segment lengths in px, from the base scale.
  const len = years.slice(1).map((y, i) => (y - years[i]) * perYear(years[i]));
  const cap = len.map((l) => l * maxStretch);
  const idx = (y: number) => years.indexOf(y);
  // Stretch: a gap that is too short grows all its segments in proportion.
  // Growing one gap can only help another, so a few passes settle it.
  for (let pass = 0; pass < 25; pass++) {
    let changed = false;
    for (const g of gaps) {
      const a = idx(g.from);
      const b = idx(g.to);
      if (a < 0 || b < 0 || b <= a) continue;
      const span = len.slice(a, b).reduce((s, l) => s + l, 0);
      if (span + 0.01 >= g.px) continue;
      const k = span > 0 ? g.px / span : 0;
      for (let i = a; i < b; i++) {
        const grown = Math.min(span > 0 ? len[i] * k : g.px / (b - a), cap[i]);
        if (grown > len[i] + 0.01) changed = true;
        len[i] = Math.max(len[i], grown);
      }
    }
    if (!changed) break;
  }
  const starts = [0];
  for (const l of len) starts.push(starts[starts.length - 1] + l);
  const y = (year: number) => {
    const yr = Math.min(END, Math.max(START, year));
    let i = years.findIndex((b, k) => k < years.length - 1 && yr >= b && yr < years[k + 1]);
    if (i < 0) i = years.length - 2;
    const t = (yr - years[i]) / (years[i + 1] - years[i] || 1);
    return starts[i] + t * len[i];
  };
  const ticks = (from: number, to: number): Tick[] => {
    const out: Tick[] = [];
    for (let yr = Math.ceil(from / 10) * 10; yr <= to; yr += 10) {
      // Tick density follows the room per year: every 100 years in the
      // old world, every 25 in the modern one.
      const step = perYear(yr) >= 9 ? 25 : perYear(yr) >= 4 ? 50 : perYear(yr) >= 2 ? 100 : 200;
      if (yr % step !== 0 || yr === 0) continue;
      out.push({ year: yr, y: y(yr), label: yearLabel(yr) });
    }
    return out;
  };
  return { y, ticks, first: START, last: END };
}
