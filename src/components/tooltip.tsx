"use client";

import { cloneElement, isValidElement, useCallback, useEffect, useId, useRef, useState, type ReactElement, type ReactNode } from "react";
import { createPortal } from "react-dom";

type Side = "top" | "bottom" | "left" | "right";
type Bind = {
  onMouseEnter?: (e: unknown) => void;
  onMouseLeave?: (e: unknown) => void;
  onFocus?: (e: unknown) => void;
  onBlur?: (e: unknown) => void;
  "aria-describedby"?: string;
};

// Tip is the site's one tooltip: a small ink card that appears beside
// whatever it wraps when the pointer rests on it or it takes focus. Works
// on buttons, links and SVG shapes alike (it only adds handlers to its
// child), and is drawn on the page itself, so no card or canvas clips it.
export function Tip({ content, side = "top", delay = 120, children }: { content: ReactNode; side?: Side; delay?: number; children: ReactElement<Bind> }) {
  const id = useId();
  const [at, setAt] = useState<{ x: number; y: number; side: Side } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const target = useRef<Element | null>(null);

  const place = useCallback(() => {
    const el = target.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    // Flip to the other side when there is no room.
    let s: Side = side;
    if (s === "top" && r.top < 64) s = "bottom";
    if (s === "bottom" && window.innerHeight - r.bottom < 64) s = "top";
    const x = s === "left" ? r.left : s === "right" ? r.right : r.left + r.width / 2;
    const y = s === "top" ? r.top : s === "bottom" ? r.bottom : r.top + r.height / 2;
    setAt({ x, y, side: s });
  }, [side]);
  const show = useCallback(
    (e: unknown) => {
      target.current = (e as { currentTarget: Element }).currentTarget;
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(place, delay);
    },
    [place, delay],
  );
  const hide = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setAt(null);
  }, []);
  useEffect(() => () => hide(), [hide]);
  // Scrolling or zooming the canvas moves the target: hide rather than drift.
  useEffect(() => {
    if (!at) return;
    const off = () => hide();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && off();
    window.addEventListener("scroll", off, true);
    window.addEventListener("wheel", off, { passive: true });
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("scroll", off, true);
      window.removeEventListener("wheel", off);
      window.removeEventListener("keydown", onKey);
    };
  }, [at, hide]);

  if (!isValidElement(children)) return children;
  // The child element may carry a ref of its own; cloning it reads nothing at render.
  // eslint-disable-next-line react-hooks/refs
  const child = cloneElement(children, {
    onMouseEnter: (e: unknown) => {
      children.props.onMouseEnter?.(e);
      show(e);
    },
    onMouseLeave: (e: unknown) => {
      children.props.onMouseLeave?.(e);
      hide();
    },
    onFocus: (e: unknown) => {
      children.props.onFocus?.(e);
      show(e);
    },
    onBlur: (e: unknown) => {
      children.props.onBlur?.(e);
      hide();
    },
    "aria-describedby": at ? id : children.props["aria-describedby"],
  });
  const shift = at?.side === "top" ? "translate(-50%, calc(-100% - 8px))" : at?.side === "bottom" ? "translate(-50%, 8px)" : at?.side === "left" ? "translate(calc(-100% - 8px), -50%)" : "translate(8px, -50%)";
  return (
    <>
      {child}
      {at &&
        typeof document !== "undefined" &&
        createPortal(
          <div role="tooltip" id={id} className="chip-in pointer-events-none fixed z-[1000] max-w-[18rem] rounded-xl bg-fg px-3 py-2 text-[12.5px] leading-snug text-bg shadow-[0_12px_32px_-12px_rgb(0_0_0/0.55)]" style={{ left: at.x, top: at.y, transform: shift }}>
            {content}
          </div>,
          document.body,
        )}
    </>
  );
}
