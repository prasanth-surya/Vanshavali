"use client";

import { useCallback, useEffect, useRef, useState } from "react";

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
