import {
  CircleAlertIcon,
  CircleCheckIcon,
  CircleHelpIcon,
  type LucideIcon,
  TriangleAlertIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";
import type { LoadLevel } from "@/modules/team/load";

type LevelKey = LoadLevel | "none";

/** Иконка и цвета уровня. Рядом всегда текст: цвет не единственный признак. */
const APPEARANCE: Record<LevelKey, { icon: LucideIcon; className: string }> = {
  normal: { icon: CircleCheckIcon, className: "bg-success/10 text-success border-success/30" },
  attention: { icon: TriangleAlertIcon, className: "bg-warning/10 text-warning border-warning/30" },
  overload: {
    icon: CircleAlertIcon,
    className: "bg-destructive/10 text-destructive border-destructive/30",
  },
  none: { icon: CircleHelpIcon, className: "bg-muted text-foreground border-border" },
};

export function getLoadLevelLabel(level: LoadLevel | null): string {
  return messages.Team.levels[level ?? "none"];
}

/** Уровень нагрузки: «Нормально», «Внимание», «Перегруз» или «Норма не задана». */
export function LoadLevelBadge({ level }: { level: LoadLevel | null }) {
  const { icon: Icon, className } = APPEARANCE[level ?? "none"];
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1 rounded-full border px-2 text-xs font-medium whitespace-nowrap",
        className,
      )}
    >
      <Icon aria-hidden className="size-3.5 shrink-0" />
      {getLoadLevelLabel(level)}
    </span>
  );
}
