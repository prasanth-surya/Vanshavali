// The graph for the app, loaded once per build.
import { loadGraph } from "./load";
import type { Graph } from "./types";

let cached: Graph | undefined;

export function getGraph(): Graph {
  cached ??= loadGraph("data");
  return cached;
}
