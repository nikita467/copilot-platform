"use client";

import { useReactFlow } from "@xyflow/react";
import { MaximizeIcon, ZoomInIcon, ZoomOutIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import messages from "@/messages/ru.json";

const t = messages.Knowledge.graph.zoom;

/**
 * Кнопки масштаба над полотном, чтобы не закрывали узлы.
 * Встроенные в React Flow не берём: у них свои иконки и размер 26 px.
 */
export function GraphControls() {
  const { zoomIn, zoomOut, fitView } = useReactFlow();
  const buttons = [
    { label: t.in, icon: ZoomInIcon, onClick: () => void zoomIn() },
    { label: t.out, icon: ZoomOutIcon, onClick: () => void zoomOut() },
    { label: t.fit, icon: MaximizeIcon, onClick: () => void fitView() },
  ];
  return (
    <div role="group" aria-label={t.label} className="flex gap-1">
      {buttons.map(({ label, icon: Icon, onClick }) => (
        <Button
          key={label}
          type="button"
          variant="outline"
          size="icon"
          aria-label={label}
          title={label}
          onClick={onClick}
        >
          <Icon aria-hidden />
        </Button>
      ))}
    </div>
  );
}
