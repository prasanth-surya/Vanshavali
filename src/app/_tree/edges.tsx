"use client";

import { BaseEdge, EdgeLabelRenderer, getSmoothStepPath, getStraightPath, Position, useViewport, type Edge, type EdgeProps } from "@xyflow/react";
import type { Fan } from "@/lib/tree/tree";

// FamilyEdge joins a parent to a child: down from the parent, along a
// horizontal run, down into the child. The run's height comes from the
// edge's lane, so neighbouring families in a row do not share one line.
// trunk collapses the fan back to one shared line, for when the view is
// zoomed far out and ten parallel lines would only be noise.
// bus, when set, is the height of the one bar all of a parent's children hang from.
export type FamilyEdgeType = Edge<{ lane?: number; fan?: Fan; trunk?: boolean; bus?: number }, "family">;
// detour: when cards sit between the two, the line dips under them to this height.
// bracket: when the spouse sits below (a widow who ruled next), the line
// leaves both cards on the left and runs down at this x.
export type MarriageEdgeType = Edge<{ detour?: number; bracket?: number }, "marriage">;
// StackEdge hangs a stacked sibling off the card above it.
export type StackEdgeType = Edge<Record<string, never>, "stack">;

// Markers: a dot where a line leaves the parent card and an arrowhead
// where it enters the child's. Edges name them by id; the "hot" pair is
// for the lines of the chosen or hovered person.
export const MARKER = { dot: "tree-dot", dotHot: "tree-dot-hot", arrow: "tree-arrow", arrowHot: "tree-arrow-hot" } as const;

export function TreeMarkers() {
  // Markers are drawn in flow units, so zoomed out they would shrink to
  // nothing. They grow as the view zooms out, up to three times.
  const { zoom } = useViewport();
  const k = Math.min(1.8, Math.max(1, 1 / zoom));
  return (
    <svg aria-hidden="true" style={{ position: "absolute", width: 0, height: 0 }}>
      <defs>
        {[MARKER.dot, MARKER.dotHot].map((id) => (
          <marker key={id} id={id} viewBox="0 0 20 10" markerWidth={20 * k} markerHeight={10 * k} refX="0" refY="5" orient="auto" markerUnits="userSpaceOnUse">
            <circle cx="8" cy="5" r="2.6" className={`tree-marker ${id === MARKER.dotHot ? "hot" : ""}`} />
          </marker>
        ))}
        {[MARKER.arrow, MARKER.arrowHot].map((id) => (
          <marker key={id} id={id} viewBox="0 0 10 10" markerWidth={9 * k} markerHeight={9 * k} refX="10" refY="5" orient="auto" markerUnits="userSpaceOnUse">
            <path d="M0,0 L10,5 L0,10 z" className={`tree-marker ${id === MARKER.arrowHot ? "hot" : ""}`} />
          </marker>
        ))}
      </defs>
    </svg>
  );
}

// Label chips take the colour of what they say: a son's line is sky like
// a prince card, a daughter's fuchsia. Solid card background, so the line
// underneath does not show through the word.
const chip: Record<string, string> = {
  son: "border-prince-line text-prince-ink",
  daughter: "border-princess-line text-princess-ink",
  child: "border-person-line text-person-ink",
};

function Chip({ text, x, y }: { text: string; x: number; y: number }) {
  return (
    <EdgeLabelRenderer>
      <div
        className={`chip-in pointer-events-none absolute z-10 inline-flex items-center gap-1 rounded-full border bg-card px-2 py-px text-[11px] font-semibold shadow-sm ${chip[text] ?? chip.child}`}
        style={{ transform: `translate(-50%, -50%) translate(${x}px, ${y}px)` }}
      >
        {text}
      </div>
    </EdgeLabelRenderer>
  );
}

function FamilyEdge({ id, sourceX, sourceY, targetX, targetY, data, label, markerStart, markerEnd, style }: EdgeProps<FamilyEdgeType>) {
  const lane = data?.lane ?? 0;
  const fan = data?.trunk || data?.bus !== undefined ? undefined : data?.fan;
  // Each child's line starts at its own point along the card's bottom edge.
  const step = fan ? Math.min(18, (fan.w - 40) / Math.max(fan.n - 1, 1)) : 0;
  const sx = fan ? sourceX + (fan.i - (fan.n - 1) / 2) * step : sourceX;
  // Lanes keep neighbouring families apart; within a family the farthest
  // child's run is highest so the lines nest instead of crossing.
  const centerY = data?.bus ?? targetY - 36 - lane * 24 - Math.min(fan?.rank ?? 0, 8) * 10;
  const [path] = getSmoothStepPath({
    sourceX: sx,
    sourceY,
    sourcePosition: Position.Bottom,
    targetX,
    targetY,
    targetPosition: Position.Top,
    borderRadius: 0,
    centerY,
  });
  return (
    <>
      <BaseEdge id={id} path={path} markerStart={markerStart} markerEnd={markerEnd} style={style} />
      {/* The chip sits on the last drop into the child, below every run, so it never covers another line. */}
      {label && <Chip text={String(label)} x={targetX} y={targetY - 18} />}
    </>
  );
}

function StackEdge({ id, sourceX, sourceY, targetX, targetY, label, markerEnd, style }: EdgeProps<StackEdgeType>) {
  const [path] = getStraightPath({ sourceX, sourceY, targetX, targetY });
  return (
    <>
      <BaseEdge id={id} path={path} markerEnd={markerEnd} style={style} />
      {label && <Chip text={String(label)} x={targetX + 58} y={targetY - 9} />}
    </>
  );
}

// MarriageEdge is the short dotted line from a ruler to a spouse card in
// the same row: one straight line. It is too short for a label; the rose
// dots say it.
function MarriageEdge({ id, sourceX, sourceY, targetX, targetY, data, style }: EdgeProps<MarriageEdgeType>) {
  const out = targetX >= sourceX ? 1 : -1;
  // Round the cards in between: out of the side, down, across underneath, up, in.
  const path =
    data?.bracket !== undefined
      ? `M ${sourceX},${sourceY} H ${data.bracket} V ${targetY} H ${targetX}`
      : data?.detour !== undefined
        ? `M ${sourceX},${sourceY} H ${sourceX + out * 14} V ${data.detour} H ${targetX - out * 14} V ${targetY} H ${targetX}`
        : getStraightPath({ sourceX, sourceY, targetX, targetY })[0];
  return <BaseEdge id={id} path={path} style={style} />;
}

// LinkEdge joins a second parent elsewhere in the tree to a child: out of
// the parent's side, across, and into the child's side, in straight runs
// with square corners.
export type LinkEdgeType = Edge<Record<string, never>, "link">;
function LinkEdge({ id, sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition, label, markerEnd, style }: EdgeProps<LinkEdgeType>) {
  // The handles say which sides the line leaves and enters: the two that face each other.
  const [path] = getSmoothStepPath({ sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition, borderRadius: 0 });
  return (
    <>
      <BaseEdge id={id} path={path} markerEnd={markerEnd} style={style} />
      {label && <Chip text={String(label)} x={targetPosition === Position.Right ? targetX + 40 : targetX - 40} y={targetY} />}
    </>
  );
}

export const edgeTypes = { family: FamilyEdge, marriage: MarriageEdge, stack: StackEdge, link: LinkEdge };
