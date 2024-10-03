import { Suspense } from "react";
import { famousWorldOf, toCanvas, toFamousCanvas, worldOf } from "@/lib/tree/world";
import { getGraph } from "@/lib/graph";
import { TreeFlow } from "./_tree/tree-flow";

// The home page is the whole story on one canvas, laid out once at build time.
export default function Home() {
  const g = getGraph();
  return (
    <Suspense fallback={<main className="fixed inset-0 bg-bg" />}>
      <TreeFlow all={toCanvas(worldOf(g))} famous={toFamousCanvas(famousWorldOf(g))} />
    </Suspense>
  );
}
