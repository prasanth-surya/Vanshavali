"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// A value that lingers: when it goes, the last one is kept (closing: true)
// so the panel showing it can slide away first. The panel says when its
// animation has ended (done); a long fallback covers a missing event, and
// reduced motion lets go at once.
export function useLinger<T>(value: T | undefined, fallbackMs = 1500): { value: T | undefined; closing: boolean; done: () => void } {
  const [kept, setKept] = useState<T | undefined>(undefined);
  const done = useCallback(() => setKept(undefined), []);
  useEffect(() => {
    if (value !== undefined) {
      const t = setTimeout(() => setKept(value), 0);
      return () => clearTimeout(t);
    }
    const quick = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = setTimeout(() => setKept(undefined), quick ? 0 : fallbackMs);
    return () => clearTimeout(t);
  }, [value, fallbackMs]);
  const closing = value === undefined && kept !== undefined;
  return { value: value ?? kept, closing, done };
}

// Open and close with an animation both ways: closing keeps the panel
// mounted for the slide-out, then lets it go.
export function useDrawer(ms = 220) {
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setClosing(false);
    setOpen(true);
  }, []);
  const hide = useCallback(() => {
    setOpen((o) => {
      if (!o) return o;
      setClosing(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        setOpen(false);
        setClosing(false);
        timer.current = null;
      }, ms);
      return o;
    });
  }, [ms]);
  const toggle = useCallback(() => {
    if (open && !closing) hide();
    else show();
  }, [open, closing, hide, show]);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  return { open, closing, show, hide, toggle };
}
