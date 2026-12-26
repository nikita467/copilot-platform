import {
  BotIcon,
  CircleAlertIcon,
  GaugeIcon,
  type LucideIcon,
  SquarePenIcon,
  TrendingDownIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";
import type { NotificationType } from "@/modules/notifications/types";

/** Красный — просрочено, оранжевый — под риском, синий — ассистент. Рядом всегда иконка и текст. */
const TYPE_APPEARANCE: Record<NotificationType, { icon: LucideIcon; className: string }> = {
  task_overdue: {
    icon: CircleAlertIcon,
    className: "bg-destructive/10 text-destructive border-destructive/30",
  },
  member_overload: { icon: GaugeIcon, className: "bg-warning/10 text-warning border-warning/30" },
  assistant_suggestion: { icon: BotIcon, className: "bg-info/10 text-info border-info/30" },
  metric_drop: {
    icon: TrendingDownIcon,
    className: "bg-destructive/10 text-destructive border-destructive/30",
  },
  task_changed: { icon: SquarePenIcon, className: "bg-muted text-foreground border-border" },
};

/** Тип уведомления: иконка + подпись. */
export function NotificationTypeBadge({ type }: { type: NotificationType }) {
  const { icon: Icon, className } = TYPE_APPEARANCE[type];
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1 rounded-full border px-2 text-xs font-medium whitespace-nowrap",
        className,
      )}
    >
      <Icon aria-hidden className="size-3.5 shrink-0" />
      {messages.Notifications.types[type]}
    </span>
  );
}
