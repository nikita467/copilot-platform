import { LockIcon } from "lucide-react";
import type { ReactNode } from "react";

import { RoomStatusBadge, RoomTypeBadge } from "@/components/shared/rooms/room-badges";
import { UserAvatar } from "@/components/shared/user-avatar/user-avatar";
import { fillTemplate } from "@/lib/fill-template";
import { formatDateTime } from "@/lib/format";
import messages from "@/messages/ru.json";
import type { RoomView } from "@/modules/rooms/types";

const t = messages.Rooms;

/** id заголовка комнаты: на него переходит фокус, когда комнату закрыли. */
export const ROOM_HEADING_ID = "room-heading";

function Time({ iso }: { iso: string }) {
  return <time dateTime={iso}>{formatDateTime(new Date(iso))}</time>;
}

type RoomHeaderProps = {
  room: RoomView;
  /** Кнопки справа от названия: «Обновить», «Закрыть комнату». */
  actions: ReactNode;
};

/** Название, тип, статус, ведущий и участники комнаты. */
export function RoomHeader({ room, actions }: RoomHeaderProps) {
  return (
    <section
      aria-labelledby={ROOM_HEADING_ID}
      className="flex flex-col gap-4 rounded-xl border bg-card p-6 text-card-foreground"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-2">
          {/* h2: h1 страницы — название раздела «Комнаты» в шапке. tabIndex — для фокуса из кода. */}
          <h2
            id={ROOM_HEADING_ID}
            tabIndex={-1}
            className="text-xl font-semibold break-words outline-none"
          >
            {room.title}
          </h2>
          <div className="flex flex-wrap gap-2">
            <RoomTypeBadge type={room.type} />
            <RoomStatusBadge status={room.status} />
          </div>
        </div>
        <div className="flex flex-wrap items-start justify-end gap-2">{actions}</div>
      </div>

      <p className="text-sm text-muted-foreground">
        {fillTemplate(t.facilitator, { name: room.facilitator.name })}
        <span aria-hidden> · </span>
        <span className="sr-only">{t.created} </span>
        <Time iso={room.createdAt} />
        {room.closedAt && (
          <>
            <span aria-hidden> · </span>
            {t.room.closedAt} <Time iso={room.closedAt} />
          </>
        )}
      </p>

      <ul aria-label={t.participants} className="flex flex-wrap gap-2">
        {room.participants.map((member) => (
          <li
            key={member.id}
            className="flex items-center gap-2 rounded-full border py-1 pr-3 pl-1 text-sm"
          >
            {/* Имя написано рядом, поэтому аватар скрыт от скринридера. */}
            <span aria-hidden>
              <UserAvatar name={member.name} size="sm" />
            </span>
            {member.id === room.viewerId
              ? fillTemplate(t.room.you, { name: member.name })
              : member.name}
          </li>
        ))}
      </ul>

      {room.status === "closed" && (
        <p className="flex items-start gap-2 rounded-lg bg-muted px-3 py-2 text-sm">
          <LockIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
          {t.room.closedNotice}
        </p>
      )}
    </section>
  );
}
