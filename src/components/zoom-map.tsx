"use client";

import { Minus, Plus, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MiniMap, type MapBox, type Pin } from "@/components/mini-map";
import { MAP, toXY } from "@/lib/map/south-asia";
import { Tip } from "@/components/tooltip";

const FULL: MapBox = [0, 0, MAP.w, MAP.h];
// Map units back to lon/lat, the inverse of toXY.
const fromXY = (x: number, y: number) => {
  const k = (MAP.bbox[2] - MAP.bbox[0]) * MAP.k;
  return { lon: MAP.bbox[0] + (x * k) / (MAP.k * MAP.w), lat: MAP.bbox[3] - (y * k) / MAP.w };
};
const MAX_ZOOM = 10;

// The map you can move about in: scroll or pinch to zoom, drag to pan,
// buttons for the rest. The window shown is a viewBox on the same SVG.
export function ZoomMap({ pins }: { pins: Pin[] }) {
  const [box, setBox] = useState<MapBox>(FULL);
  const wrap = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const drag = useRef<{ x: number; y: number; box: MapBox; moved: boolean; pinch?: number } | null>(null);
  // Distance between two fingers while a touch pinch is on; null otherwise.
  const pinch = useRef<number | null>(null);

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
  // Pinch is read from touch events the same way: phones (iOS Safari above
  // all) take a two-finger gesture for page zoom unless touchmove is
  // cancelled, and pointer capture on the first finger can starve the
  // second of events. While two fingers are down the pointer handlers
  // below stand aside.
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
    const span = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length < 2) return;
      e.preventDefault();
      pinch.current = span(e.touches);
      if (drag.current) drag.current.moved = true;
    };
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length < 2 || pinch.current === null) return;
      e.preventDefault();
      const d = span(e.touches);
      const mx = (e.touches[0].clientX + e.touches[1].clientX) / 2;
      const my = (e.touches[0].clientY + e.touches[1].clientY) / 2;
      const factor = d / pinch.current;
      pinch.current = d;
      setBox((b) => {
        const p = toMap(mx, my, b);
        const w = b[2] / factor;
        const h = b[3] / factor;
        return clamp([p.x - ((p.x - b[0]) / b[2]) * w, p.y - ((p.y - b[1]) / b[3]) * h, w, h]);
      });
    };
    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length >= 2) return;
      pinch.current = null;
      // The finger left behind must not yank the map to where the drag began.
      if (drag.current) drag.current = null;
    };
    const onGesture = (e: Event) => e.preventDefault();
    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("touchstart", onTouchStart, { passive: false });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    el.addEventListener("touchend", onTouchEnd);
    el.addEventListener("touchcancel", onTouchEnd);
    el.addEventListener("gesturestart", onGesture);
    return () => {
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", onTouchEnd);
      el.removeEventListener("touchcancel", onTouchEnd);
      el.removeEventListener("gesturestart", onGesture);
    };
  }, [clamp, toMap]);

  const onPointerDown = (e: React.PointerEvent) => {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...pointers.current.values()];
    drag.current = { x: e.clientX, y: e.clientY, box, moved: false, pinch: pts.length === 2 ? Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) : undefined };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (pinch.current !== null) return;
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
    if (!drag.current.moved && Math.abs(dx) + Math.abs(dy) > 4) {
      // Only a real drag takes the pointer; a plain click must still reach the pin.
      drag.current.moved = true;
      wrap.current?.setPointerCapture(e.pointerId);
    }
    if (!drag.current.moved) return;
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
  // Dots that would sit on top of each other at this zoom become one dot
  // with a count; a click on it zooms in until they come apart.
  const shown = useMemo<Pin[]>(() => {
    const scale = box[2] / MAP.w;
    const reach = 13 * scale; // map units that are about 13 px on screen
    const pts = pins.map((p) => ({ p, xy: toXY(p.lon, p.lat) }));
    const used = new Array(pts.length).fill(false);
    const out: Pin[] = [];
    for (let i = 0; i < pts.length; i++) {
      if (used[i]) continue;
      const group = [i];
      used[i] = true;
      for (let j = i + 1; j < pts.length; j++) {
        if (used[j]) continue;
        if (Math.hypot(pts[j].xy[0] - pts[i].xy[0], pts[j].xy[1] - pts[i].xy[1]) < reach) {
          group.push(j);
          used[j] = true;
        }
      }
      if (group.length === 1) {
        out.push(pts[i].p);
        continue;
      }
      const members = group.map((k) => pts[k]);
      const cx = members.reduce((s, m) => s + m.xy[0], 0) / members.length;
      const cy = members.reduce((s, m) => s + m.xy[1], 0) / members.length;
      const names = members.map((m) => m.p.place && !m.p.place.startsWith("now ") && m.p.place !== m.p.label ? m.p.place : m.p.label);
      out.push({
        // The cluster sits at the members' centre: back from map units to lat/lon.
        ...fromXY(cx, cy),
        label: `${members.length} places close together`,
        kind: "Tap to zoom in",
        lines: [...names.slice(0, 7), ...(names.length > 7 ? [`and ${names.length - 7} more`] : [])],
        big: members.some((m) => m.p.big),
        war: members.some((m) => m.p.war),
        count: members.length,
        onClick: () => zoomAt(2.5, cx, cy),
      });
    }
    return out;
  }, [pins, box, zoomAt]);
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
        <MiniMap pins={shown} frame={false} box={box} />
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
