// loadGraph reads the data folder into one graph. Build-time only: it
// uses the file system. Shared files (references, places) come first,
// then every dynasty folder; staging folders are never read.

import fs from "node:fs";
import path from "node:path";
import type { Edge, Graph, Node, Reference } from "./types";

export function loadGraph(dataDir = "data"): Graph {
  const g: Graph = { nodes: new Map(), edges: [], references: readJSON<Record<string, Reference>>(path.join(dataDir, "references.json")) };
  addNodes(g, path.join(dataDir, "places.json"));
  const entries = fs.readdirSync(dataDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name === "staging") continue;
    const dir = path.join(dataDir, entry.name);
    for (const file of fs.readdirSync(dir).sort()) {
      if (!file.endsWith(".json")) continue;
      const p = path.join(dir, file);
      if (file === "edges.json") g.edges.push(...readJSON<Edge[]>(p));
      else addNodes(g, p);
    }
  }
  return g;
}

function addNodes(g: Graph, file: string) {
  if (!fs.existsSync(file)) return;
  for (const node of readJSON<Node[]>(file)) {
    if (g.nodes.has(node.id)) throw new Error(`duplicate id ${node.id} in ${file}`);
    g.nodes.set(node.id, node);
  }
}

function readJSON<T>(file: string): T {
  return JSON.parse(fs.readFileSync(file, "utf8")) as T;
}
