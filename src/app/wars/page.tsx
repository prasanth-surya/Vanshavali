import type { Metadata } from "next";
import { Suspense } from "react";
import { getGraph } from "@/lib/graph";
import { buildWarMap, warCards } from "@/lib/tree/warmap";
import { buildWars } from "@/lib/tree/wars";
import { worldOf } from "@/lib/tree/world";
import { WarsHome } from "@/app/_phone/wars-home";
import type { Period } from "./_wars/wars-flow";

export const metadata: Metadata = {
  title: "Wars · Vanshavali",
  description: "Every war from the Vedic age to 1947 down one timeline: who fought whom, who won, and what changed.",
};

// The wars page: every battle and siege along one timeline of years. The
// cards travel once; four layouts place them (years down or across, all
// wars or the ones to remember).
export default function WarsPage() {
  const g = getGraph();
  const view = buildWars(g, worldOf(g));
  const cards = warCards(view);
  const maps = { down: buildWarMap(view), downTop: buildWarMap(view, { topOnly: true }), across: buildWarMap(view, { across: true }), acrossTop: buildWarMap(view, { topOnly: true, across: true }) };
  const periods: Period[] = view.periods.map((p) => {
    const wars = p.groups.flatMap((gr) => (gr.kind === "series" ? gr.wars : [gr.war])).sort((a, b) => a.year - b.year);
    return { id: p.id, title: p.title, years: p.years, order: p.order, first: wars[0].id, firstTop: wars.find((w) => w.top)?.id };
  });
  // The canvas reads ?who=, ?all= and ?across= from the URL, so it renders inside a Suspense boundary.
  return (
    <Suspense fallback={<main className="fixed inset-0 bg-bg" />}>
      <WarsHome cards={cards} maps={maps} periods={periods} />
    </Suspense>
  );
}
