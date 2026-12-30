"use client";

import { useEffect, useState } from "react";
import { TreeFlow } from "@/app/_tree/tree-flow";
import type { CanvasWorld } from "@/lib/tree/world";
import { PhoneView } from "./phone-view";

// A phone gets the chapter list, anything wider the canvas. Decided once
// the page is in the browser; until then nothing is drawn, so neither view flashes.
export function Home({ famous }: { famous: CanvasWorld }) {
  const [phone, setPhone] = useState<boolean | null>(null);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const read = () => setPhone(mq.matches);
    read();
    mq.addEventListener("change", read);
    return () => mq.removeEventListener("change", read);
  }, []);
  if (phone === null) return <main className="fixed inset-0 bg-bg" />;
  if (phone) return <PhoneView famous={famous} />;
  return <TreeFlow famous={famous} />;
}
