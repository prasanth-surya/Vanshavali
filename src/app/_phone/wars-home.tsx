"use client";

import { useEffect, useState } from "react";
import { WarsFlow, type Period, type WarMaps } from "@/app/wars/_wars/wars-flow";
import type { WarCard } from "@/lib/tree/wars";
import { WarsList } from "./wars-list";

// A phone gets the list, anything wider the timeline canvas.
export function WarsHome({ cards, maps, periods }: { cards: WarCard[]; maps: WarMaps; periods: Period[] }) {
  const [phone, setPhone] = useState<boolean | null>(null);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const read = () => setPhone(mq.matches);
    read();
    mq.addEventListener("change", read);
    return () => mq.removeEventListener("change", read);
  }, []);
  if (phone === null) return <main className="fixed inset-0 bg-bg" />;
  if (phone) return <WarsList cards={cards} periods={periods} />;
  return <WarsFlow cards={cards} maps={maps} periods={periods} />;
}
