import { ListTodoIcon } from "lucide-react";

import { EmptyState } from "@/components/shared/empty-state";
import { AddAgendaItemForm } from "@/components/shared/rooms/room-page/add-agenda-item-form";
import { AgendaItem } from "@/components/shared/rooms/room-page/agenda-item";
import messages from "@/messages/ru.json";
import type { BacklogTask, RoomView } from "@/modules/rooms/types";

const t = messages.Rooms.room.agenda;

const HEADING_ID = "agenda-heading";

type AgendaSectionProps = { room: RoomView; backlog: BacklogTask[] };

/** Повестка планирования или груминга: пункты по порядку и форма добавления для ведущего. */
export function AgendaSection({ room, backlog }: AgendaSectionProps) {
  return (
    <section aria-labelledby={HEADING_ID} className="flex flex-col gap-4">
      <h2 id={HEADING_ID} className="text-lg font-semibold">
        {t.title}
      </h2>
      {room.can.manage && <AddAgendaItemForm roomId={room.id} tasks={backlog} />}
      {room.agenda.length === 0 ? (
        <EmptyState
          icon={ListTodoIcon}
          title={t.emptyTitle}
          description={room.can.manage ? t.emptyManage : t.emptyView}
        />
      ) : (
        <ol className="flex flex-col gap-4">
          {room.agenda.map((item, index) => (
            <AgendaItem key={item.id} room={room} item={item} position={index + 1} />
          ))}
        </ol>
      )}
    </section>
  );
}
