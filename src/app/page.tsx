import { Suspense } from "react";
import { famousWorldOf, toCanvas } from "@/lib/tree/world";
import { getGraph } from "@/lib/graph";
import { Home as HomeView } from "./_phone/home";

// The home page is the whole story: one canvas on a desktop, a chapter list
// on a phone. Both laid out once at build time. The page ships the famous
// canvas; everyone comes from /data/all.json when asked for.
export default function Home() {
  const g = getGraph();
  return (
    <Suspense fallback={<main className="fixed inset-0 bg-bg" />}>
      <HomeView famous={toCanvas(famousWorldOf(g))} />
    </Suspense>
  );
}
