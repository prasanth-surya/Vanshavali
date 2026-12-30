"use client";

import "@xyflow/react/dist/style.css";
import { Background, BackgroundVariant, Controls, ReactFlow, type Edge, type Node, type NodeMouseHandler } from "@xyflow/react";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import type { Tree, TreeNode } from "@/lib/tree/tree";
import { edgeTypes, MARKER, TreeMarkers } from "./edges";
import { PersonCard, type PersonCardNode } from "./nodes";

// MiniTree is one person's own family drawn with the home page's cards
// and lines: parents above, spouses beside, children below. It sits in
// a page, so the page keeps the scroll wheel; the tree pans by drag and
// zooms with its buttons. Clicking a relative opens their page.
const nodeTypes = { person: PersonCard };

export function MiniTree({ tree, focus }: { tree: Tree; focus: string }) {
  const router = useRouter();
  const byId = useMemo(() => new Map(tree.nodes.map((n) => [n.id, n])), [tree]);
  const nodes = useMemo<PersonCardNode[]>(
    () =>
      tree.nodes.map((n) => ({
        id: n.id,
        type: "person" as const,
        position: { x: n.x, y: n.y },
        data: { ...n, detail: "full" as const },
        selected: n.id === focus,
        draggable: false,
        connectable: false,
        className: n.id === focus ? undefined : "cursor-pointer",
      })),
    [tree, focus],
  );
  const edges = useMemo<Edge[]>(
    () =>
      tree.edges.map((e) => {
        const owner = e.via ?? e.source;
        const mine = owner === focus || e.target === focus;
        const child = e.kind === "child" && owner === focus ? byId.get(e.target) : undefined;
        return {
          id: e.id,
          source: e.source,
          target: e.target,
          type: e.kind === "marriage" ? "marriage" : e.route === "stack" ? "stack" : e.route === "link" ? "default" : "family",
          sourceHandle: e.kind === "marriage" || e.route === "link" ? "r" : undefined,
          targetHandle: e.kind === "marriage" || e.route === "link" ? "l" : undefined,
          label: child ? (child.gender === "f" ? "daughter" : child.gender === "m" ? "son" : child.role === "princess" ? "daughter" : child.role === "prince" ? "son" : "child") : undefined,
          markerStart: e.kind === "child" ? (mine ? MARKER.dotHot : MARKER.dot) : undefined,
          markerEnd: e.kind === "child" ? (mine ? MARKER.arrowHot : MARKER.arrow) : undefined,
          data: { lane: e.lane, fan: e.fan },
          className: `tree-edge ${e.kind === "marriage" ? "marriage" : ""} ${e.route === "link" ? "link" : ""} ${mine ? "near" : ""}`,
          selectable: false,
          focusable: false,
        };
      }),
    [tree, focus, byId],
  );
  const open: NodeMouseHandler<Node> = (_, n) => {
    const t = byId.get(n.id) as TreeNode | undefined;
    if (t && n.id !== focus) router.push(t.href);
  };
  return (
    <div className="tree-flow h-[30rem] overflow-hidden rounded-3xl border border-border bg-bg">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        fitView
        fitViewOptions={{ padding: 0.12 }}
        minZoom={0.2}
        maxZoom={1.6}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable={false}
        nodesFocusable={false}
        edgesFocusable={false}
        zoomOnScroll={false}
        zoomOnPinch
        zoomOnDoubleClick={false}
        panOnScroll={false}
        preventScrolling={false}
        onNodeClick={open}
        className="tree-flow"
      >
        <TreeMarkers />
        <Background variant={BackgroundVariant.Dots} gap={22} size={1.6} />
        <Controls showInteractive={false} position="bottom-right" />
      </ReactFlow>
    </div>
  );
}
