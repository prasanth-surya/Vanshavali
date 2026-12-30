"use client";

import { Minus, Plus, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { MiniMap, type MapBox, type Pin } from "@/components/mini-map";
import { MAP } from "@/lib/map/south-asia";
import { Tip } from "@/components/tooltip";

const FULL: MapBox = [0, 0, MAP.w, MAP.h];
const MAX_ZOOM = 10;

// The map you can move about in: scroll or pinch to zoom, drag to pan,
// buttons for the rest. The window shown is a viewBox on the same SVG.
export function ZoomMap({ pins }: { pins: Pin[] }) {
  const [box, setBox] = useState<MapBox>(FULL);
  const wrap = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const drag = useRef<{ x: number; y: number; box: MapBox; moved: boolean; pinch?: number } | null>(null);

  // Keep the window inside the map and never wider than the map.
  const clamp = useCallback((b: MapBox): MapBox => {
    const w = Math.min(MAP.w, Math.max(MAP.w / MAX_ZOOM, b[2]));
    const h = (w * MAP.h) / MAP.w;
    const x = Math.min(MAP.w - w, Math.max(0, b[0]));
    const y = Math.min(MAP.h - h, Math.max(0, b[1]));
    return [x, y, w, h];
  }, []);
  // Zoom by a factor about a point given in map units.
  const zoomAt = useCallback(
    (factor: number, px: number, py: number) => {
      setBox((b) => {
        const w = b[2] / factor;
        const h = b[3] / factor;
        return clamp([px - ((px - b[0]) / b[2]) * w, py - ((py - b[1]) / b[3]) * h, w, h]);
      });
    },
    [clamp],
  );
  // Screen point to map units, through the current window.
  const toMap = useCallback(
    (clientX: number, clientY: number, b: MapBox) => {
      const r = wrap.current!.getBoundingClientRect();
      return { x: b[0] + ((clientX - r.left) / r.width) * b[2], y: b[1] + ((clientY - r.top) / r.height) * b[3] };
    },
    [],
  );

  // Wheel must be a non-passive listener to stop the page scrolling.
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = Math.exp(-e.deltaY * 0.0015);
      setBox((b) => {
        const p = toMap(e.clientX, e.clientY, b);
        const w = b[2] / factor;
        const h = b[3] / factor;
        return clamp([p.x - ((p.x - b[0]) / b[2]) * w, p.y - ((p.y - b[1]) / b[3]) * h, w, h]);
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [clamp, toMap]);

  const onPointerDown = (e: React.PointerEvent) => {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    wrap.current?.setPointerCapture(e.pointerId);
    const pts = [...pointers.current.values()];
    drag.current = { x: e.clientX, y: e.clientY, box, moved: false, pinch: pts.length === 2 ? Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) : undefined };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current || !pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...pointers.current.values()];
    const r = wrap.current!.getBoundingClientRect();
    if (pts.length === 2 && drag.current.pinch) {
      // Pinch: zoom about the midpoint by how far the fingers moved apart.
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const mid = toMap((pts[0].x + pts[1].x) / 2, (pts[0].y + pts[1].y) / 2, box);
      zoomAt(d / drag.current.pinch, mid.x, mid.y);
      drag.current.pinch = d;
      drag.current.moved = true;
      return;
    }
    const dx = e.clientX - drag.current.x;
    const dy = e.clientY - drag.current.y;
    if (Math.abs(dx) + Math.abs(dy) > 4) drag.current.moved = true;
    const b = drag.current.box;
    setBox(clamp([b[0] - (dx / r.width) * b[2], b[1] - (dy / r.height) * b[3], b[2], b[3]]));
  };
  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 0) {
      // A drag must not open the pin it ended on.
      const moved = drag.current?.moved;
      drag.current = null;
      if (moved) {
        const stop = (ev: Event) => {
          ev.preventDefault();
          ev.stopPropagation();
        };
        wrap.current?.addEventListener("click", stop, { capture: true, once: true });
        setTimeout(() => wrap.current?.removeEventListener("click", stop, { capture: true }), 0);
      }
    }
  };
  const zoomed = box[2] < MAP.w - 1;
  const step = (factor: number) => zoomAt(factor, box[0] + box[2] / 2, box[1] + box[3] / 2);
  return (
    <div className="relative">
      <div
        ref={wrap}
        className={`touch-none select-none ${zoomed ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in"}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={(e) => {
          const p = toMap(e.clientX, e.clientY, box);
          zoomAt(2, p.x, p.y);
        }}
      >
        <MiniMap pins={pins} frame={false} box={box} />
      </div>
      <div className="absolute top-3 right-3 flex flex-col gap-1 rounded-xl border border-border bg-card/95 p-1 shadow-[0_8px_24px_-12px_rgb(0_0_0/0.4)] backdrop-blur-md">
        <Tip content="Zoom in" side="left">
          <button type="button" onClick={() => step(1.6)} aria-label="Zoom in" className="grid size-9 place-items-center rounded-lg transition-colors hover:bg-fg/8">
            <Plus className="size-4" aria-hidden="true" />
          </button>
        </Tip>
        <Tip content="Zoom out" side="left">
          <button type="button" onClick={() => step(1 / 1.6)} disabled={!zoomed} aria-label="Zoom out" className="grid size-9 place-items-center rounded-lg transition-colors hover:bg-fg/8 disabled:opacity-30 disabled:hover:bg-transparent">
            <Minus className="size-4" aria-hidden="true" />
          </button>
        </Tip>
        <Tip content="Whole map" side="left">
          <button type="button" onClick={() => setBox(FULL)} disabled={!zoomed} aria-label="Whole map" className="grid size-9 place-items-center rounded-lg transition-colors hover:bg-fg/8 disabled:opacity-30 disabled:hover:bg-transparent">
            <RotateCcw className="size-4" aria-hidden="true" />
          </button>
        </Tip>
      </div>
      {zoomed && <p className="pointer-events-none absolute bottom-3 left-3 rounded-md bg-card/90 px-2 py-1 text-[11px] text-muted tabular-nums">{Math.round(MAP.w / box[2])}×</p>}
    </div>
  );
}
