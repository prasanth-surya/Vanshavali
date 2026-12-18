// The wars timeline: every war as a card at its year along one axis. Down
// the page in up to two columns (years on the rail at the left), or across
// the page in as many rows as crowded years need (years on the rail at the
// bottom). Built once at build time, for each of the four views; the
// canvas draws the cards from the wars view and places them from here.
import { ageBands, ageOf, makeAxis, WAR_ERAS, type AgeBand, type AgeKey, type Gap, type Tick } from "./timeline";
import type { WarCard, WarsView } from "./wars";

const WAR_CARD = { w: 340, h: 78, gap: 12 };
const WAR_CARD_ACROSS = { w: 280, h: 74, gap: 12 };
const COLS = [0, WAR_CARD.w + 28]; // x of each column, years down
const PAD = 60;
// Centuries with no war at all are squeezed: a quiet stretch never takes
// more than this many pixels, so the page is wars, not blank space. The
// rail's years bunch up over such a stretch and say so.
const MAX_QUIET = 320;

export type WarPos = { x: number; y: number; w: number; h: number; age: AgeKey };
// ticks and ages are given along the time axis: y when years run down, x when across.
export type WarMap = { across: boolean; ids: string[]; pos: Record<string, WarPos>; ticks: Tick[]; ages: AgeBand[]; w: number; h: number };

export function warCards(view: WarsView): WarCard[] {
  return view.periods.flatMap((p) => p.groups.flatMap((gr) => (gr.kind === "series" ? gr.wars : [gr.war]))).sort((a, b) => a.year - b.year);
}

export function buildWarMap(view: WarsView, opts: { topOnly?: boolean; across?: boolean } = {}): WarMap {
  const { topOnly = false, across = false } = opts;
  const card = across ? WAR_CARD_ACROSS : WAR_CARD;
  const along = across ? card.w : card.h; // a card's size along the time axis
  const lanes = across ? 3 : COLS.length; // how many cards may share one moment
  const cards = warCards(view).filter((c) => !topOnly || c.top);
  // The axis stretches so that, over any run of years, the wars in it fit
  // the lanes; what still collides moves along to the next free spot.
  const gaps: Gap[] = [];
  for (let i = 0; i + 1 < cards.length; i++) if (cards[i + 1].year > cards[i].year) gaps.push({ from: cards[i].year, to: cards[i + 1].year, px: (along + card.gap) / lanes });
  const axis = makeAxis(gaps, 4, WAR_ERAS);
  const first = cards[0]?.year ?? 0;
  // The squeeze: a piecewise map over the base axis, built from the wars' years.
  const years = [...new Set(cards.map((c) => c.year))];
  const base = years.map((y) => axis.y(y));
  const squeezed = [base[0] ?? 0];
  for (let i = 1; i < base.length; i++) squeezed.push(squeezed[i - 1] + Math.min(base[i] - base[i - 1], MAX_QUIET));
  const squash = (py: number) => {
    if (!base.length || py <= base[0]) return py - (base[0] ?? 0) + (squeezed[0] ?? 0);
    const k = base.length - 1;
    if (py >= base[k]) return squeezed[k] + (py - base[k]);
    let i = base.findIndex((b, j) => j < k && py >= b && py < base[j + 1]);
    if (i < 0) i = k - 1;
    const t = (py - base[i]) / (base[i + 1] - base[i] || 1);
    return squeezed[i] + t * (squeezed[i + 1] - squeezed[i]);
  };
  const tOf = (year: number) => squash(axis.y(year));
  const start = tOf(first) - PAD;
  // Lanes: columns when years run down, rows when across. Across, a new
  // row opens whenever every row is still busy at that moment.
  const floor: number[] = across ? [] : COLS.map(() => -Infinity);
  const pos: Record<string, WarPos> = {};
  const ids: string[] = [];
  for (const c of cards) {
    const want = tOf(c.year) - start;
    let lane = 0;
    if (across) {
      lane = floor.findIndex((f) => f <= want);
      if (lane < 0) {
        floor.push(-Infinity);
        lane = floor.length - 1;
      }
    } else for (let i = 1; i < floor.length; i++) if (Math.max(want, floor[i]) < Math.max(want, floor[lane])) lane = i;
    const t = Math.max(want, floor[lane]);
    floor[lane] = t + along + card.gap;
    const age = ageOf(c.year).key;
    pos[c.id] = across ? { x: t, y: lane * (card.h + card.gap), w: card.w, h: card.h, age } : { x: COLS[lane], y: t, w: card.w, h: card.h, age };
    ids.push(c.id);
  }
  const last = cards[cards.length - 1]?.year ?? first;
  const shift = (py: number) => squash(py) - start;
  const ticks = axis.ticks(first - 100, last + 50).map((t) => ({ ...t, y: shift(t.y) }));
  const ages = ageBands(axis, first - 100, last + 50).map((a) => ({ ...a, y0: shift(a.y0), y1: shift(a.y1) }));
  const extent = Math.max(0, ...ids.map((id) => (across ? pos[id].x + pos[id].w : pos[id].y + pos[id].h)));
  const rows = across ? floor.length : 0;
  return across
    ? { across, ids, pos, ticks, ages, w: extent + 120, h: rows * (card.h + card.gap) + 40 }
    : { across, ids, pos, ticks, ages, w: COLS[COLS.length - 1] + card.w, h: extent + 120 };
}
