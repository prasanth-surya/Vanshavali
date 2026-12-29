import type { Metadata } from "next";
import { Suspense } from "react";
import { getGraph } from "@/lib/graph";
import { buildFacts } from "@/lib/compare";
import { Compare } from "./compare";

export const metadata: Metadata = {
  title: "Compare two rulers",
  description: "Put any two rulers side by side: how long they lived and ruled, how many wars they won, what to remember about each.",
};

// Compare two rulers: the facts for every famous person travel once; the
// page reads ?a= and ?b= from the URL, so it renders inside a Suspense boundary.
export default function ComparePage() {
  const facts = buildFacts(getGraph());
  return (
    <Suspense fallback={<main className="min-h-dvh bg-bg" />}>
      <Compare facts={facts} />
    </Suspense>
  );
}
