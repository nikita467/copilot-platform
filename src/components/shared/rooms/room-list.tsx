import Link from "next/link";

import { RoomStatusBadge, RoomTypeBadge } from "@/components/shared/rooms/room-badges";
import { UserAvatar } from "@/components/shared/user-avatar/user-avatar";
import { fillTemplate } from "@/lib/fill-template";
import { formatDateTime } from "@/lib/format";
import { countLabel } from "@/lib/plural";
import messages from "@/messages/ru.json";
import type { RoomListItem } from "@/modules/rooms/types";

const t = messages.Rooms;

/** Карточки комнат: название, тип, статус, ведущий, дата и участники. */
export function RoomList({ rooms }: { rooms: RoomListItem[] }) {
  return (
    <ul aria-label={t.list} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {rooms.map((room) => (
        <li
          key={room.id}
          className="flex flex-col gap-4 rounded-xl border bg-card p-4 text-sm text-card-foreground"
        >
          <div className="flex flex-col gap-2">
            <h2 className="text-base font-medium break-words">
              <Link
                href={`/rooms/${room.id}`}
                className="rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring"
              >
                {room.title}
              </Link>
            </h2>
            <div className="flex flex-wrap gap-2">
              <RoomTypeBadge type={room.type} />
              <RoomStatusBadge status={room.status} />
            </div>
          </div>
          <p className="text-muted-foreground">
            {fillTemplate(t.facilitator, { name: room.facilitator.name })}
            <span aria-hidden> · </span>
            <span className="sr-only">{t.created} </span>
            <time dateTime={room.createdAt}>{formatDateTime(new Date(room.createdAt))}</time>
          </p>
          <div className="mt-auto flex items-center gap-2">
            <ul aria-label={t.participants} className="flex -space-x-2">
              {room.participants.map((member) => (
                <li key={member.id} className="rounded-full ring-2 ring-card">
                  <UserAvatar name={member.name} size="sm" />
                </li>
              ))}
            </ul>
            <span aria-hidden className="text-muted-foreground">
              {countLabel(room.participants.length, t.participantsCount)}
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}
