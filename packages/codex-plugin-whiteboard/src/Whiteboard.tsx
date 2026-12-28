import {
  Background, BackgroundVariant, Controls, MarkerType, MiniMap, Panel, ReactFlow,
  useReactFlow, useViewport,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { VisitNode } from "./VisitNode";
import type { Canvas, VisitNode as Visit } from "./types";

const DEFAULT_ZOOM = 0.75;
const nodeTypes = { visit: VisitNode };
const miniMapColors = {
  Task: "#94a3b8",
  Vision: "#ffd304",
  Wish: "#4ade80",
};
const edgeOptions = {
  type: "smoothstep",
  markerEnd: { type: MarkerType.ArrowClosed, color: "#94a3b8" },
};

function ZoomIndicator() {
  const { zoom } = useViewport();
  const { zoomTo } = useReactFlow();
  return (
    <Panel position="top-right">
      <button
        type="button"
        className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium tabular-nums text-slate-600 shadow-sm hover:bg-slate-50"
        title="恢复默认缩放 75%"
        onClick={() => zoomTo(DEFAULT_ZOOM, { duration: 200 })}
      >
        {Math.round(zoom * 100)}%
      </button>
    </Panel>
  );
}

export function Whiteboard({ nodes, edges }: Canvas) {
  return (
    <ReactFlow<Visit>
      defaultNodes={nodes}
      defaultEdges={edges}
      nodeTypes={nodeTypes}
      defaultEdgeOptions={edgeOptions}
      nodesDraggable={false}
      minZoom={0.05}
      nodesConnectable={false}
      deleteKeyCode={null}
      fitView
      fitViewOptions={{ nodes: [{ id: nodes[0].id }], minZoom: DEFAULT_ZOOM, maxZoom: DEFAULT_ZOOM }}
    >
      <Background variant={BackgroundVariant.Dots} gap={20} size={1.5} color="#cbd5e1" />
      <MiniMap<Visit>
        pannable
        nodeColor={node => node.data.highlight ? "#2563eb" : miniMapColors[node.data.kind]}
        maskColor="rgba(241,245,249,0.55)"
        maskStrokeColor="#2563eb"
        maskStrokeWidth={2}
      />
      <Controls showInteractive={false} />
      <ZoomIndicator />
    </ReactFlow>
  );
}
