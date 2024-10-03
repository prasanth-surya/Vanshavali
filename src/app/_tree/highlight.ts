// Pure helpers for the tree: who lights up with a chosen card, and search.

import type { Tree, TreeNode } from "@/lib/tree/tree";

// relatedTo is the chosen person with their spouses, parents and children
// (the cards joined to them), plus every ancestor and descendant, so the
// whole line stands out when the rest fades.
export function relatedTo(tree: Pick<Tree, "nodes" | "edges">, id: string): { near: Set<string>; line: Set<string> } {
  const up = new Map<string, string[]>();
  const down = new Map<string, string[]>();
  const partners: string[] = [];
  for (const e of tree.edges) {
    // A chained line (spouse to spouse, or sibling to sibling in a stack)
    // still belongs to the person it hangs from: via.
    const from = e.via ?? e.source;
    if (e.kind === "marriage") {
      if (from === id) partners.push(e.target);
      if (e.target === id) partners.push(from);
      continue;
    }
    down.set(from, [...(down.get(from) ?? []), e.target]);
    up.set(e.target, [...(up.get(e.target) ?? []), from]);
  }
  const walk = (links: Map<string, string[]>) => {
    const seen = new Set<string>();
    const queue = [id];
    while (queue.length) {
      const cur = queue.shift()!;
      for (const next of links.get(cur) ?? []) {
        if (seen.has(next)) continue;
        seen.add(next);
        queue.push(next);
      }
    }
    return seen;
  };
  const near = new Set([id, ...partners, ...(up.get(id) ?? []), ...(down.get(id) ?? [])]);
  const line = new Set([...walk(up), ...walk(down)]);
  for (const n of near) line.delete(n);
  return { near, line };
}

export function matchNodes(tree: Pick<Tree, "nodes">, query: string, limit = 8): TreeNode[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  // Other spellings count too: "Khilji" finds Alauddin Khalji.
  const miss = 9;
  const score = (n: TreeNode) =>
    Math.min(
      ...[n.name, ...(n.otherNames ?? [])].map((raw) => {
        const name = raw.toLowerCase();
        if (name.startsWith(q)) return 0;
        if (name.split(/\s+/).some((w) => w.startsWith(q))) return 1;
        if (name.includes(q)) return 2;
        return miss;
      }),
    );
  return tree.nodes
    .map((n) => ({ n, s: score(n) }))
    .filter((x) => x.s < miss)
    .sort((a, b) => a.s - b.s || a.n.y - b.n.y || a.n.x - b.n.x)
    .slice(0, limit)
    .map((x) => x.n);
}
