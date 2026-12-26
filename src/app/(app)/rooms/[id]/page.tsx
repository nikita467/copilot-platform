import { ArrowLeftIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { RoleNotice } from "@/components/shared/auth/role-notice";
import { AgendaSection } from "@/components/shared/rooms/room-page/agenda-section";
import { CloseRoomButton } from "@/components/shared/rooms/room-page/close-room-button";
import { RefreshButton } from "@/components/shared/rooms/room-page/refresh-button";
import { RetroBoard } from "@/components/shared/rooms/room-page/retro/retro-board";
import { RoomHeader } from "@/components/shared/rooms/room-page/room-header";
import { buttonVariants } from "@/components/ui/button";
import { currentUserCan } from "@/lib/current-member";
import messages from "@/messages/ru.json";
import { hasAgenda, hasRetroBoard } from "@/modules/rooms/types";

import { loadRoomPage } from "./controller";

const t = messages.Rooms.room;

/** Заголовок вкладки — название комнаты. */
export async function generateMetadata({ params }: PageProps<"/rooms/[id]">): Promise<Metadata> {
  const { id } = await params;
  const { room } = await loadRoomPage(id);
  return { title: room.title };
}

/** Комната: шапка с участниками, «Обновить», «Закрыть комнату», повестка или доска ретро. */
export default async function RoomPage({ params }: PageProps<"/rooms/[id]">) {
  const { id } = await params;
  const { room, backlog, loadedAt } = await loadRoomPage(id);
  const canEdit = await currentUserCan("rooms.edit");
  // Ведущему могли сменить роль на «наблюдатель»: тогда закрыть комнату он уже не может.
  const canClose = canEdit && room.facilitator.id === room.viewerId;

  return (
    <div className="flex flex-col gap-6">
      <Link href="/rooms" className={buttonVariants({ variant: "ghost", className: "self-start" })}>
        <ArrowLeftIcon aria-hidden data-icon="inline-start" />
        {t.backToList}
      </Link>
      <RoomHeader
        room={room}
        actions={
          <>
            <RefreshButton loadedAt={loadedAt} />
            {/* Остаётся и после закрытия: в нём сообщение «Комната закрыта» для скринридера. */}
            {canClose && <CloseRoomButton roomId={room.id} closed={room.status === "closed"} />}
          </>
        }
      />
      {!canEdit && <RoleNotice />}
      {hasAgenda(room.type) && <AgendaSection room={room} backlog={backlog} />}
      {hasRetroBoard(room.type) && <RetroBoard room={room} />}
    </div>
  );
}
