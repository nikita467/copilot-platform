import {
  CalendarRangeIcon,
  CircleDotIcon,
  HistoryIcon,
  ListChecksIcon,
  LockIcon,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";
import type { RoomStatus, RoomType } from "@/modules/rooms/types";

const t = messages.Rooms;

const BADGE =
  "inline-flex h-6 shrink-0 items-center gap-1 rounded-full border px-2 text-xs font-medium whitespace-nowrap";

export const ROOM_TYPE_ICONS: Record<RoomType, LucideIcon> = {
  planning: CalendarRangeIcon,
  retro: HistoryIcon,
  grooming: ListChecksIcon,
};

/** Тип комнаты: иконка и текст. Цвет нейтральный: тип не говорит о риске или срочности. */
export function RoomTypeBadge({ type }: { type: RoomType }) {
  const Icon = ROOM_TYPE_ICONS[type];
  return (
    <span className={cn(BADGE, "border-border bg-muted text-foreground")}>
      <Icon aria-hidden className="size-3.5 shrink-0" />
      {t.types[type]}
    </span>
  );
}

const STATUS_APPEARANCE: Record<RoomStatus, { icon: LucideIcon; className: string }> = {
  open: { icon: CircleDotIcon, className: "border-success/30 bg-success/10 text-success" },
  closed: { icon: LockIcon, className: "border-border bg-muted text-muted-foreground" },
};

/** Статус комнаты. Цвет не единственный признак: рядом всегда иконка и текст. */
export function RoomStatusBadge({ status }: { status: RoomStatus }) {
  const { icon: Icon, className } = STATUS_APPEARANCE[status];
  return (
    <span className={cn(BADGE, className)}>
      <Icon aria-hidden className="size-3.5 shrink-0" />
      {t.statuses[status]}
    </span>
  );
}
