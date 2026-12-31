import {
  CalendarClockIcon,
  CircleAlertIcon,
  CircleDotIcon,
  LockIcon,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";
import type { SprintState } from "@/modules/sprints/types";

const APPEARANCE: Record<SprintState, { icon: LucideIcon; className: string }> = {
  planned: { icon: CalendarClockIcon, className: "border-border bg-muted text-foreground" },
  active: { icon: CircleDotIcon, className: "border-success/30 bg-success/10 text-success" },
  overdue: { icon: CircleAlertIcon, className: "border-warning/30 bg-warning/10 text-warning" },
  closed: { icon: LockIcon, className: "border-border bg-muted text-foreground" },
};

/** Состояние спринта. Цвет не единственный признак: рядом всегда иконка и текст. */
export function SprintStateBadge({ state }: { state: SprintState }) {
  const { icon: Icon, className } = APPEARANCE[state];
  return (
    <span
      className={cn(
        "inline-flex h-6 shrink-0 items-center gap-1 rounded-full border px-2 text-xs font-medium whitespace-nowrap",
        className,
      )}
    >
      <Icon aria-hidden className="size-3.5 shrink-0" />
      {messages.Sprints.states[state]}
    </span>
  );
}
