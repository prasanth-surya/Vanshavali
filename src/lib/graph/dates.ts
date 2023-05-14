// Reading, comparing and writing historical dates. A date is only ever as
// precise as its precision says, so "1527" is never shown as 1 January.

import type { HDate, Precision } from "./types";

export type DateParts = { year: number; month?: number; day?: number };

const shapes: Record<Precision, RegExp> = {
  day: /^(-?\d{4})-(\d{2})-(\d{2})$/,
  month: /^(-?\d{4})-(\d{2})$/,
  year: /^(-?\d{4})$/,
  decade: /^(-?\d{3}0)$/,
  century: /^(-?\d{2}00)$/,
};

// parseHDate returns the parts the precision allows, or null when the
// value is not written at exactly that precision.
export function parseHDate(d: HDate): DateParts | null {
  const m = shapes[d.precision]?.exec(d.value);
  if (!m) return null;
  const year = Number(m[1]);
  const month = m[2] === undefined ? undefined : Number(m[2]);
  const day = m[3] === undefined ? undefined : Number(m[3]);
  if (month !== undefined && (month < 1 || month > 12)) return null;
  if (day !== undefined && (day < 1 || day > daysIn(year, month!))) return null;
  const parts: DateParts = { year };
  if (month !== undefined) parts.month = month;
  if (day !== undefined) parts.day = day;
  return parts;
}

// compareHDates orders two dates by the parts both have: 14 Feb 1556 and
// 1556 are the same date as far as anyone can tell.
export function compareHDates(a: HDate, b: HDate): number {
  const pa = parseHDate(a);
  const pb = parseHDate(b);
  if (!pa || !pb) return 0;
  if (pa.year !== pb.year) return pa.year - pb.year;
  if (pa.month === undefined || pb.month === undefined) return 0;
  if (pa.month !== pb.month) return pa.month - pb.month;
  if (pa.day === undefined || pb.day === undefined) return 0;
  return pa.day - pb.day;
}

function daysIn(year: number, month: number): number {
  if (month === 2) return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0 ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function ordinal(n: number): string {
  const r = n % 100;
  if (r >= 11 && r <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}

export function formatHDate(d: HDate): string {
  const p = parseHDate(d);
  if (!p) return d.value;
  const bce = p.year < 0;
  const year = Math.abs(p.year);
  const era = bce ? " BCE" : "";
  let text: string;
  switch (d.precision) {
    case "day":
      text = `${p.day} ${months[p.month! - 1]} ${year}${era}`;
      break;
    case "month":
      text = `${months[p.month! - 1]} ${year}${era}`;
      break;
    case "year":
      text = `${year}${era}`;
      break;
    case "decade":
      text = `${year}s${era}`;
      break;
    case "century":
      text = `${ordinal(year / 100 + 1)} century${era}`;
      break;
  }
  if (d.certainty === "estimated") text = `c. ${text}`;
  if (d.certainty === "disputed") text = `${text} (disputed)`;
  return text;
}

// isCoarse says a date is too loose to catch an impossibility against:
// uncertain, or known only to a decade or century.
export function isCoarse(d: HDate): boolean {
  return d.certainty !== "attested" || d.precision === "decade" || d.precision === "century";
}
