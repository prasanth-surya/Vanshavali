"use client";

import { Search } from "lucide-react";
import { useId, useState } from "react";
import type { Tree, TreeNode } from "@/lib/tree/tree";
import { matchNodes } from "./highlight";

// Find looks a person up by name and moves the tree to them.
export function Find({ tree, onPick }: { tree: Pick<Tree, "nodes">; onPick: (node: TreeNode) => void }) {
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const listId = useId();
  const matches = matchNodes(tree, q);

  function pick(n: TreeNode) {
    onPick(n);
    setQ("");
    setActive(0);
  }

  return (
    <div className="relative">
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
      <input
        type="search"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setActive(0);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => Math.min(a + 1, matches.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (e.key === "Enter" && matches[active]) pick(matches[active]);
          else if (e.key === "Escape") setQ("");
        }}
        placeholder="Find a person"
        aria-label="Find a person"
        aria-controls={listId}
        autoComplete="off"
        className="h-10 w-full rounded-xl border border-border bg-bg pr-3 pl-9 text-sm text-fg transition-colors placeholder:text-muted focus:border-fg/40 focus:outline-none"
      />
      {matches.length > 0 && (
        <ul id={listId} role="listbox" className="absolute inset-x-0 top-12 z-20 rounded-xl border border-border bg-card p-1 shadow-[0_16px_40px_-16px_rgb(0_0_0/0.45)]">
          {matches.map((n, i) => (
            <li key={n.id} role="option" aria-selected={i === active}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(n)}
                className={`flex w-full justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-sm ${i === active ? "bg-fg/8" : "hover:bg-fg/6"}`}
              >
                <span className="font-medium">{n.name}</span>
                <span className="text-muted tabular-nums">{n.lived}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
