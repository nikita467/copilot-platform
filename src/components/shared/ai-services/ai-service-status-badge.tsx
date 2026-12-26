import { CircleCheckIcon, CircleOffIcon, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";
import type { AiServiceStatus } from "@/modules/ai-services/types";

/** Иконка и цвета статуса. Цвет не единственный признак: рядом всегда текст. */
const APPEARANCE: Record<AiServiceStatus, { icon: LucideIcon; className: string }> = {
  enabled: { icon: CircleCheckIcon, className: "bg-success/10 text-success border-success/30" },
  disabled: { icon: CircleOffIcon, className: "bg-muted text-foreground border-border" },
};

/** «Включён» или «Выключен». */
export function AiServiceStatusBadge({ status }: { status: AiServiceStatus }) {
  const { icon: Icon, className } = APPEARANCE[status];
  return (
    <span
      className={cn(
        "inline-flex h-6 shrink-0 items-center gap-1 rounded-full border px-2 text-xs font-medium whitespace-nowrap",
        className,
      )}
    >
      <Icon aria-hidden className="size-3.5 shrink-0" />
      {messages.AiServices.status[status]}
    </span>
  );
}
