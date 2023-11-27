import type { Role } from "./tree";

// One pigment per role (tokens in globals.css): the card's wash and line,
// the ink for the role word, and the soft ink for the years. Server-safe,
// so pages and the tree's client components share it.
export const roleTone: Record<Role, { card: string; ink: string; soft: string; chip: string; ring: string }> = {
  emperor: { card: "bg-emperor-bg border-emperor-line", ink: "text-emperor-ink", soft: "text-emperor-soft", chip: "border-emperor-line bg-card/70 text-emperor-ink", ring: "ring-emperor-line" },
  consort: { card: "bg-consort-bg border-consort-line", ink: "text-consort-ink", soft: "text-consort-soft", chip: "border-consort-line bg-card/70 text-consort-ink", ring: "ring-consort-line" },
  prince: { card: "bg-prince-bg border-prince-line", ink: "text-prince-ink", soft: "text-prince-soft", chip: "border-prince-line bg-card/70 text-prince-ink", ring: "ring-prince-line" },
  princess: { card: "bg-princess-bg border-princess-line", ink: "text-princess-ink", soft: "text-princess-soft", chip: "border-princess-line bg-card/70 text-princess-ink", ring: "ring-princess-line" },
  person: { card: "bg-person-bg border-person-line", ink: "text-person-ink", soft: "text-person-soft", chip: "border-person-line bg-card/70 text-person-ink", ring: "ring-person-line" },
};

// Each chapter (a dynasty or period) wears its own hue, so a box is
// recognisable before its title is read. Hues step round the colour wheel
// by the golden angle, so chapters that sit side by side never look alike.
// The people cards keep their role pigments; only the box is tinted.
export function chapterTone(order: number) {
  const h = Math.round((order * 137.508 + 20) % 360);
  return {
    wash: `light-dark(oklch(0.955 0.03 ${h}), oklch(0.245 0.03 ${h}))`,
    line: `light-dark(oklch(0.8 0.07 ${h}), oklch(0.42 0.06 ${h}))`,
    ink: `light-dark(oklch(0.42 0.12 ${h}), oklch(0.85 0.09 ${h}))`,
    dot: `light-dark(oklch(0.72 0.12 ${h}), oklch(0.7 0.11 ${h}))`,
  };
}
