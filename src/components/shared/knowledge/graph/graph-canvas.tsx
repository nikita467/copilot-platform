"use client";

import "@xyflow/react/dist/base.css";

import { MarkerType, ReactFlow, type ReactFlowInstance, ReactFlowProvider } from "@xyflow/react";
import { useMemo, useRef } from "react";

import { GraphControls } from "@/components/shared/knowledge/graph/graph-controls";
import { type FlowEdge, GraphEdgeLine } from "@/components/shared/knowledge/graph/graph-edge";
import {
  type FlowNode,
  GraphNodeButton,
  type OpenNode,
} from "@/components/shared/knowledge/graph/graph-node";
import messages from "@/messages/ru.json";
import type { KnowledgeGraph } from "@/modules/knowledge/graph";
import {
  getStartViewport,
  type GraphLayout,
  layoutGraph,
  NODE_HEIGHT,
  NODE_WIDTH,
} from "@/modules/knowledge/graph-layout";
import { getLinkLabel } from "@/modules/knowledge/link-groups";

// Вне компонента: новый объект при каждой отрисовке заставил бы React Flow строить всё заново.
const NODE_TYPES = { knowledge: GraphNodeButton };
const EDGE_TYPES = { knowledge: GraphEdgeLine };
const MARKER = { type: MarkerType.ArrowClosed, width: 20, height: 20 };
const MIN_ZOOM = 0.2;

const toFlowNodes = ({ nodes }: GraphLayout, onOpen: OpenNode): FlowNode[] =>
  nodes.map(({ node, position }) => ({
    id: node.key,
    type: "knowledge",
    position,
    width: NODE_WIDTH,
    height: NODE_HEIGHT,
    data: { node, onOpen },
    // Узлы невыбираемые, и React Flow выключает им мышь. Кнопке внутри она нужна.
    style: { pointerEvents: "all" },
    // Убираем английское «node»: скринридеру хватает самой кнопки внутри.
    domAttributes: { "aria-roledescription": undefined },
  }));

function toFlowEdges({ nodes, edges }: GraphLayout): FlowEdge[] {
  const titles = new Map(nodes.map(({ node }) => [node.key, node.title]));
  return edges.map(({ edge, path, text, label }) => ({
    id: edge.id,
    type: "knowledge",
    source: edge.source,
    target: edge.target,
    data: { path, text, label },
    markerEnd: MARKER,
    // «Связано с» одинаково в обе стороны, поэтому и наконечника два.
    ...(edge.type === "relates_to" && { markerStart: MARKER }),
    // Связи скринридер читает в таблице. Подпись — вместо английской «Edge from…» по умолчанию.
    ariaRole: "presentation",
    ariaLabel: `${titles.get(edge.source)} — ${text} — ${titles.get(edge.target)}`,
    domAttributes: { "aria-hidden": true },
  }));
}

type GraphCanvasProps = { graph: KnowledgeGraph; onOpen: OpenNode };

/** Полотно с графом: его можно двигать и масштабировать, но не менять. */
export function GraphCanvas({ graph, onOpen }: GraphCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const layout = useMemo(
    () => layoutGraph(graph, ({ type }) => getLinkLabel({ type, direction: "out" })),
    [graph],
  );
  const nodes = useMemo(() => toFlowNodes(layout, onOpen), [layout, onOpen]);
  const edges = useMemo(() => toFlowEdges(layout), [layout]);

  function showStart(flow: ReactFlowInstance<FlowNode, FlowEdge>) {
    const container = containerRef.current;
    if (!container) return;
    const size = { width: container.clientWidth, height: container.clientHeight };
    void flow.setViewport(getStartViewport(layout, size));
  }

  return (
    // Провайдер снаружи: кнопкам масштаба над полотном тоже нужен доступ к нему.
    <ReactFlowProvider>
      <div className="flex flex-col gap-2">
        <div className="flex justify-end">
          <GraphControls />
        </div>
        <div
          ref={containerRef}
          className="h-[70svh] min-h-96 overflow-hidden rounded-xl border bg-background"
        >
          <ReactFlow
            aria-label={messages.Knowledge.graph.label}
            nodes={nodes}
            edges={edges}
            nodeTypes={NODE_TYPES}
            edgeTypes={EDGE_TYPES}
            onInit={showStart}
            minZoom={MIN_ZOOM}
            // Цвет наконечников берётся из наших токенов в globals.css.
            defaultMarkerColor={null}
            // Граф только для чтения, а фокус и клавиши — у кнопок внутри узлов.
            nodesDraggable={false}
            nodesConnectable={false}
            nodesFocusable={false}
            edgesFocusable={false}
            elementsSelectable={false}
            disableKeyboardA11y
            deleteKeyCode={null}
            selectionKeyCode={null}
            multiSelectionKeyCode={null}
            // Иначе пробел уходил бы полотну, а не кнопке.
            panActivationKeyCode={null}
            // Колесо прокручивает страницу. Масштаб — кнопками, щипком или Ctrl + колесо.
            zoomOnScroll={false}
            preventScrolling={false}
            zoomOnDoubleClick={false}
          ></ReactFlow>
        </div>
      </div>
    </ReactFlowProvider>
  );
}
