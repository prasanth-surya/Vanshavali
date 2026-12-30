// Finding things by name, forgiving the spelling: Khilji finds Khalji,
// Chatrapati finds Chhatrapati, Tipu Sultan finds Tipu, Akbr finds Akbar.

export type FindKind = "person" | "war" | "chapter" | "place";
export type FindItem = { id: string; name: string; otherNames?: string[]; note?: string; kind: FindKind; href?: string };

// Indian names reach English by many roads. Fold the usual pairs so the
// spellings meet: aspirates lose their h, v and w are one, q is k, z is j,
// long vowels are short, double letters are single.
export function fold(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/x/g, "ks")
    .replace(/chh|ch/g, "c")
    .replace(/kh|q/g, "k")
    .replace(/gh/g, "g")
    .replace(/jh|z/g, "j")
    .replace(/th/g, "t")
    .replace(/dh/g, "d")
    .replace(/ph|f/g, "f")
    .replace(/bh/g, "b")
    .replace(/sh/g, "s")
    .replace(/w/g, "v")
    .replace(/ee|ea|ie/g, "i")
    .replace(/oo|ou/g, "u")
    .replace(/aa/g, "a")
    .replace(/(.)\1+/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

// Edit distance, capped: we only care whether two words are within reach.
function within(a: string, b: string, max: number): boolean {
  if (Math.abs(a.length - b.length) > max) return false;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = cur[0];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      best = Math.min(best, cur[j]);
    }
    if (best > max) return false;
    prev = cur;
  }
  return prev[b.length] <= max;
}

const slack = (w: string) => (w.length >= 8 ? 2 : w.length >= 5 ? 1 : 0);

// How well a name answers the query: 0 is a prefix, 1 a word's prefix,
// 2 somewhere inside, 3 a near miss, 9 no match. Every word of the query
// must find a home in the name.
export function scoreName(name: string, query: string): number {
  const n = fold(name);
  const q = fold(query);
  if (!q) return 9;
  if (n.startsWith(q)) return 0;
  const words = n.split(" ");
  const qs = q.split(" ");
  if (qs.every((t) => words.some((w) => w.startsWith(t)))) return 1;
  if (n.includes(q)) return 2;
  if (qs.every((t) => words.some((w) => w.startsWith(t) || within(w, t, slack(t)) || (t.length >= 4 && w.length > t.length && within(w.slice(0, t.length), t, slack(t)))))) return 3;
  return 9;
}

export function matchItems<T extends FindItem>(items: T[], query: string, limit = 8): T[] {
  const q = query.trim();
  if (!q) return [];
  const rank: Record<FindKind, number> = { person: 0, chapter: 1, war: 2, place: 3 };
  // The name itself beats another spelling or a title; among equals, the
  // shorter name (Shivaji before Shivaji's daughter-in-law).
  return items
    .map((it) => {
      const own = scoreName(it.name, q);
      const other = Math.min(9, ...(it.otherNames ?? []).map((nm) => scoreName(nm, q)));
      return { it, s: Math.min(own, other), viaOther: other < own ? 1 : 0 };
    })
    .filter((x) => x.s < 9)
    .sort((a, b) => a.s - b.s || a.viaOther - b.viaOther || rank[a.it.kind] - rank[b.it.kind] || a.it.name.length - b.it.name.length || a.it.name.localeCompare(b.it.name))
    .slice(0, limit)
    .map((x) => x.it);
}
