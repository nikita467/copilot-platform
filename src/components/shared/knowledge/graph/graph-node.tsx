"use client";

import { Handle, type Node, type NodeProps, Position, useReactFlow } from "@xyflow/react";
import type { FocusEvent } from "react";

import { ENTRY_TYPE_ICONS } from "@/components/shared/knowledge/entry-type-badge";
import { KINDS } from "@/components/shared/knowledge/kinds";
import messages from "@/messages/ru.json";
import type { GraphNode } from "@/modules/knowledge/graph";
import { NODE_HEIGHT, NODE_WIDTH } from "@/modules/knowledge/graph-layout";

const t = messages.Knowledge;

export type OpenNode = (node: GraphNode, button: HTMLButtonElement) => void;
export type FlowNode = Node<{ node: GraphNode; onOpen: OpenNode }, "knowledge">;

/** Что написано над названием: «Запись · Решение», «Задача» или «Агент». */
function getKindText(node: GraphNode): string {
  const kind = t.links.kinds[node.kind];
  return node.kind === "entry" ? `${kind} · ${t.types[node.entryType]}` : kind;
}

function isInside(element: Element, container: Element): boolean {
  const [inner, outer] = [element.getBoundingClientRect(), container.getBoundingClientRect()];
  return (
    inner.left >= outer.left &&
    inner.right <= outer.right &&
    inner.top >= outer.top &&
    inner.bottom <= outer.bottom
  );
}

/** Узел — обычная кнопка: Tab, Enter и пробел работают сами. */
export function GraphNodeButton({
  data: { node, onOpen },
  positionAbsoluteX,
  positionAbsoluteY,
}: NodeProps<FlowNode>) {
  const { getZoom, setCenter } = useReactFlow();
  const Icon = node.kind === "entry" ? ENTRY_TYPE_ICONS[node.entryType] : KINDS[node.kind].icon;

  /** Фокус с клавиатуры ушёл за край полотна — сдвигаем полотно, без анимации. */
  function revealOnFocus({ currentTarget: button }: FocusEvent<HTMLButtonElement>) {
    const canvas = button.closest(".react-flow");
    if (!canvas || !button.matches(":focus-visible") || isInside(button, canvas)) return;
    void setCenter(positionAbsoluteX + NODE_WIDTH / 2, positionAbsoluteY + NODE_HEIGHT / 2, {
      zoom: getZoom(),
    });
  }

  return (
    <>
      {/* Стрелки рисуем по своим координатам, но без этих точек React Flow их не покажет. */}
      <Handle type="target" position={Position.Left} aria-hidden className="opacity-0" />
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={(event) => onOpen(node, event.currentTarget)}
        onFocus={revealOnFocus}
        className="flex size-full cursor-pointer flex-col gap-1 rounded-lg border border-muted-foreground bg-card p-3 text-left text-card-foreground outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-3 focus-visible:ring-ring"
      >
        <span className="flex items-center gap-1.5 text-xs">
          <Icon aria-hidden className="size-3.5 shrink-0" />
          {getKindText(node)}
        </span>
        <span className="line-clamp-2 text-sm leading-5 font-medium break-words">{node.title}</span>
      </button>
      <Handle type="source" position={Position.Right} aria-hidden className="opacity-0" />
    </>
  );
}
