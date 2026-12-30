"use client";

import { useCallback, useRef, useState } from "react";
import { asset } from "@/lib/base";
import type { CanvasWorld } from "@/lib/tree/world";

// The canvas of everyone is fetched once, the first time it is needed, so
// the home page loads with the famous canvas alone.
export function useAllWorld() {
  const [all, setAll] = useState<CanvasWorld | null>(null);
  const [loading, setLoading] = useState(false);
  const promise = useRef<Promise<CanvasWorld> | null>(null);
  const loadAll = useCallback(() => {
    if (!promise.current) {
      setLoading(true);
      promise.current = fetch(asset("/data/all.json"))
        .then((r) => r.json() as Promise<CanvasWorld>)
        .then((w) => {
          setAll(w);
          setLoading(false);
          return w;
        })
        .catch((err) => {
          promise.current = null;
          setLoading(false);
          throw err;
        });
    }
    return promise.current;
  }, []);
  return { all, loaded: all !== null, loading, loadAll };
}
