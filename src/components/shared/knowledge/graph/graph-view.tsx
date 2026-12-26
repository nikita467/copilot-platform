"use client";

import dynamic from "next/dynamic";
import { useCallback, useRef, useState } from "react";

import { GraphPanel } from "@/components/shared/knowledge/graph/graph-panel";
import { LINKS_TABLE_ID } from "@/components/shared/knowledge/graph/links-table-id";
import { GraphSkeleton } from "@/components/shared/skeletons";
import messages from "@/messages/ru.json";
import type { GraphNode, KnowledgeGraph } from "@/modules/knowledge/graph";

const t = messages.Knowledge.graph;

// React Flow загружается отдельно и только здесь: список записей от него не тяжелеет.
const GraphCanvas = dynamic(
  () => import("@/components/shared/knowledge/graph/graph-canvas").then((m) => m.GraphCanvas),
  { ssr: false, loading: () => <GraphSkeleton /> },
);

/** Граф и боковая панель выбранного узла. */
export function GraphView({ graph }: { graph: KnowledgeGraph }) {
  const [node, setNode] = useState<GraphNode | null>(null);
  const [open, setOpen] = useState(false);
  const openedFrom = useRef<HTMLButtonElement>(null);

  const handleOpen = useCallback((next: GraphNode, button: HTMLButtonElement) => {
    openedFrom.current = button;
    setNode(next);
    setOpen(true);
  }, []);

  return (
    <div className="relative">
      <a
        href={`#${LINKS_TABLE_ID}`}
        className="sr-only rounded-lg border bg-background px-3 py-2 text-sm font-medium text-heading shadow-lg outline-none focus-visible:not-sr-only focus-visible:absolute focus-visible:top-2 focus-visible:left-2 focus-visible:z-10 focus-visible:ring-3 focus-visible:ring-ring"
      >
        {t.skipToLinks}
      </a>
      <GraphCanvas graph={graph} onOpen={handleOpen} />
      {/* Узел не сбрасываем при закрытии: панель уезжает с текстом, а не пустой. */}
      {node && (
        <GraphPanel node={node} open={open} onOpenChange={setOpen} finalFocus={openedFrom} />
      )}
    </div>
  );
}
