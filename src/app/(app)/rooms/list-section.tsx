import { MessagesSquareIcon } from "lucide-react";

import { EmptyState } from "@/components/shared/empty-state";
import { RoomList } from "@/components/shared/rooms/room-list";
import { currentUserCan } from "@/lib/current-member";
import messages from "@/messages/ru.json";

import { loadRooms } from "./controller";

const t = messages.Rooms;

/** Список комнат или подсказка, если комнат ещё нет. */
export async function RoomsListSection() {
  const rooms = await loadRooms();
  if (rooms.length === 0) {
    const canEdit = await currentUserCan("rooms.edit");
    return (
      <EmptyState
        icon={MessagesSquareIcon}
        title={t.emptyTitle}
        description={canEdit ? t.emptyDescription : t.emptyReadOnly}
      />
    );
  }
  return <RoomList rooms={rooms} />;
}
