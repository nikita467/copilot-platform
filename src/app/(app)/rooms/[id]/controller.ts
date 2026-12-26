import { io } from "next/cache";
import { notFound } from "next/navigation";
import { cache } from "react";

import { getCurrentActor } from "@/lib/current-member";
import { parseRoomEntityId } from "@/modules/rooms/room-input-schema";
import { getBacklogOptions, getRoomView } from "@/modules/rooms/service";
import { hasAgenda, type BacklogTask, type RoomView } from "@/modules/rooms/types";

export type RoomPageData = {
  room: RoomView;
  /** Что ведущий может добавить в повестку. Остальным не нужно: пусто. */
  backlog: BacklogTask[];
  /** Когда данные прочитаны из базы: «Обновлено в 14:32» после кнопки «Обновить». */
  loadedAt: string;
};

/**
 * Контроллер страницы комнаты: проверяет id из адреса и зовёт сервис. В базу не ходит.
 * Неверный id или комнаты нет — страница «Комната не найдена» (404).
 * cache: заголовок вкладки и сама страница берут одни и те же данные за один запрос.
 */
export const loadRoomPage = cache(async (rawId: string): Promise<RoomPageData> => {
  const id = parseRoomEntityId(rawId);
  if (id === null) notFound();

  // Голоса меняются всё время: читаем при каждом запросе, а не из заготовки страницы.
  await io();
  const room = await getRoomView(id, await getCurrentActor());
  if (room === null) notFound();

  const canAddTasks = room.can.manage && hasAgenda(room.type);
  const backlog = canAddTasks ? await getBacklogOptions(id) : [];
  return { room, backlog, loadedAt: new Date().toISOString() };
});
