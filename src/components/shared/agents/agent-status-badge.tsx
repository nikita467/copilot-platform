import { CirclePauseIcon, CirclePlayIcon, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";
import type { AgentStatus } from "@/modules/agents/types";

/** Иконка и цвета статуса. Цвет не единственный признак: рядом всегда текст. */
const APPEARANCE: Record<AgentStatus, { icon: LucideIcon; className: string }> = {
  active: { icon: CirclePlayIcon, className: "bg-success/10 text-success border-success/30" },
  paused: { icon: CirclePauseIcon, className: "bg-muted text-foreground border-border" },
};

/** «Активен» или «На паузе». */
export function AgentStatusBadge({ status }: { status: AgentStatus }) {
  const { icon: Icon, className } = APPEARANCE[status];
  return (
    <span
      className={cn(
        "inline-flex h-6 shrink-0 items-center gap-1 rounded-full border px-2 text-xs font-medium whitespace-nowrap",
        className,
      )}
    >
      <Icon aria-hidden className="size-3.5 shrink-0" />
      {messages.Agents.status[status]}
    </span>
  );
}
