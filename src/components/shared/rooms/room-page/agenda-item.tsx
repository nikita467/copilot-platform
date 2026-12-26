import Link from "next/link";

import { DecisionBlock } from "@/components/shared/rooms/room-page/decision-block";
import { ReadinessBadges } from "@/components/shared/rooms/room-page/readiness-badges";
import { VoteForm } from "@/components/shared/rooms/room-page/vote-form";
import { VoteResult } from "@/components/shared/rooms/room-page/vote-result";
import { fillTemplate } from "@/lib/fill-template";
import messages from "@/messages/ru.json";
import type { AgendaItemView, RoomView } from "@/modules/rooms/types";
import { tourBlock } from "@/modules/tour/steps";

const t = messages.Rooms.room.agenda;

type AgendaItemProps = {
  room: Pick<RoomView, "id" | "title" | "type" | "participants" | "can">;
  item: AgendaItemView;
  position: number;
};

/** Пункт повестки: задача, голосование, итог и решение ведущего. */
export function AgendaItem({ room, item, position }: AgendaItemProps) {
  return (
    <li
      {...(position === 1 && tourBlock("agenda"))}
      className="flex flex-col gap-4 rounded-xl border bg-card p-4 text-card-foreground"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="text-base font-medium break-words">
          <span className="sr-only">{fillTemplate(t.item, { position })}: </span>
          <span aria-hidden className="text-muted-foreground">
            {position}.{" "}
          </span>
          <Link
            href={`/tasks/${item.taskId}`}
            className="rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring"
          >
            {item.taskTitle}
          </Link>
        </h3>
        {room.type === "grooming" && (
          <ReadinessBadges hasEstimate={item.hasEstimate} hasRice={item.hasRice} />
        )}
      </div>

      {room.can.vote && (
        <VoteForm
          roomId={room.id}
          itemId={item.id}
          taskTitle={item.taskTitle}
          myVote={item.votes.myVote}
        />
      )}
      <VoteResult votes={item.votes} participants={room.participants} canVote={room.can.vote} />
      <DecisionBlock
        roomId={room.id}
        roomTitle={room.title}
        item={item}
        canManage={room.can.manage}
        canConvert={room.can.convert}
        averageHours={item.votes.summary?.average ?? null}
      />
    </li>
  );
}
