import {
  CircleAlertIcon,
  CircleCheckIcon,
  CircleDashedIcon,
  CircleIcon,
  EyeIcon,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { type DisplayStatus, getTaskStatusLabel } from "@/modules/tasks/task-status";

type StatusAppearance = { icon: LucideIcon; className: string };

/** Иконка и цвета каждого статуса. Цвет не единственный признак: рядом всегда иконка и текст. */
export const STATUS_APPEARANCE: Record<DisplayStatus, StatusAppearance> = {
  todo: { icon: CircleIcon, className: "bg-muted text-foreground border-border" },
  in_progress: { icon: CircleDashedIcon, className: "bg-info/10 text-info border-info/30" },
  review: { icon: EyeIcon, className: "bg-review/10 text-review border-review/30" },
  done: { icon: CircleCheckIcon, className: "bg-success/10 text-success border-success/30" },
  overdue: {
    icon: CircleAlertIcon,
    className: "bg-destructive/10 text-destructive border-destructive/30",
  },
};

type StatusBadgeProps = {
  status: DisplayStatus;
  className?: string;
};

/** Бейдж статуса задачи: иконка + подпись на подложке цвета статуса. */
export function StatusBadge({ status, className }: StatusBadgeProps) {
  const { icon: Icon, className: colors } = STATUS_APPEARANCE[status];
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1 rounded-full border px-2 text-xs font-medium whitespace-nowrap",
        colors,
        className,
      )}
    >
      <Icon aria-hidden className="size-3.5 shrink-0" />
      {getTaskStatusLabel(status)}
    </span>
  );
}
