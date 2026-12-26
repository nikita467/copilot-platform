import Link from "next/link";

import { fillTemplate } from "@/lib/fill-template";
import { formatHours } from "@/lib/format";
import messages from "@/messages/ru.json";
import type { RoomResult } from "@/modules/rooms/types";

const t = messages.Report.rooms;

/** Комнаты, где за неделю что-то решили. */
export function ReportRooms({ rooms }: { rooms: RoomResult[] }) {
  if (rooms.length === 0) return <p className="text-sm text-muted-foreground">{t.empty}</p>;
  return (
    <ul className="flex flex-col divide-y">
      {rooms.map((room) => (
        <li key={room.id} className="flex flex-col gap-3 py-4 text-sm first:pt-0 last:pb-0">
          <h3 className="font-semibold">
            <Link
              href={`/rooms/${room.id}`}
              className="rounded-sm break-words text-heading underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring"
            >
              {room.title}
            </Link>
            <span className="font-normal text-muted-foreground">
              {" "}
              · {messages.Rooms.types[room.type]}
            </span>
          </h3>
          {room.decisions.length > 0 && (
            <div className="flex flex-col gap-2">
              <h4 className="text-muted-foreground">{t.decisions}</h4>
              <ul className="flex flex-col gap-3">
                {room.decisions.map(({ taskId, taskTitle, text, hours }) => (
                  <li key={taskId} className="flex flex-col gap-1">
                    <span className="font-medium break-words">{taskTitle}</span>
                    <span className="break-words whitespace-pre-line">{text}</span>
                    {hours !== null && (
                      <span className="text-muted-foreground">
                        {fillTemplate(t.hours, { hours: formatHours(hours) })}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {room.outcomes.length > 0 && (
            <div className="flex flex-col gap-2">
              <h4 className="text-muted-foreground">{t.outcomes}</h4>
              <ul className="flex flex-col gap-1">
                {room.outcomes.map(({ kind, targetId, title }) => (
                  <li key={targetId} className="break-words">
                    {t.kinds[kind]}: {title}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
