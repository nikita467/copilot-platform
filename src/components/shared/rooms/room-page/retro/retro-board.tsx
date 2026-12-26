import { RetroColumn } from "@/components/shared/rooms/room-page/retro/retro-column";
import messages from "@/messages/ru.json";
import { RETRO_COLUMNS, type RoomView } from "@/modules/rooms/types";

const t = messages.Rooms.room.retro;

const HEADING_ID = "retro-heading";

type RetroBoardProps = {
  room: Pick<RoomView, "id" | "title" | "viewerId" | "retroCards" | "can">;
};

/** Доска ретро: три колонки. На узком экране колонки идут друг под другом. */
export function RetroBoard({ room }: RetroBoardProps) {
  return (
    <section aria-labelledby={HEADING_ID} className="flex flex-col gap-4">
      <h2 id={HEADING_ID} className="text-lg font-semibold">
        {t.title}
      </h2>
      <div className="grid items-start gap-4 lg:grid-cols-3">
        {RETRO_COLUMNS.map((column) => (
          <RetroColumn
            key={column}
            roomId={room.id}
            roomTitle={room.title}
            column={column}
            cards={room.retroCards.filter((card) => card.column === column)}
            viewerId={room.viewerId}
            canAdd={room.can.addCards}
            canConvert={room.can.convert}
          />
        ))}
      </div>
    </section>
  );
}
