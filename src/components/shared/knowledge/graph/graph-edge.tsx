"use client";

import { BaseEdge, type Edge, EdgeLabelRenderer, type EdgeProps } from "@xyflow/react";

import type { PlacedEdge } from "@/modules/knowledge/graph-layout";

export type FlowEdge = Edge<Pick<PlacedEdge, "path" | "text" | "label">, "knowledge">;

/** Стрелка с подписью. Путь и место подписи уже посчитала раскладка. */
export function GraphEdgeLine({ data, markerStart, markerEnd }: EdgeProps<FlowEdge>) {
  if (!data) return null;
  const { path, text, label } = data;
  return (
    <>
      <BaseEdge path={path} markerStart={markerStart} markerEnd={markerEnd} interactionWidth={0} />
      <EdgeLabelRenderer>
        {/* Скринридер читает связи в таблице: подписи без концов стрелки ему ничего не скажут. */}
        <span
          aria-hidden
          className="absolute rounded-sm border bg-card px-1.5 text-xs leading-5 whitespace-nowrap text-card-foreground"
          style={{ transform: `translate(-50%, -50%) translate(${label.x}px, ${label.y}px)` }}
        >
          {text}
        </span>
      </EdgeLabelRenderer>
    </>
  );
}
