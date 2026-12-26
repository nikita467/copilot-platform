import { io } from "next/cache";

import { getCurrentUser } from "@/lib/current-member";
import { getRoomList } from "@/modules/rooms/service";
import type { RoomListItem } from "@/modules/rooms/types";

// Контроллер раздела «Комнаты» для страниц: зовёт сервис. В базу не ходит.

export async function loadRooms(): Promise<RoomListItem[]> {
  // Читаем при каждом запросе: в заготовке страницы список устарел бы.
  await io();
  await getCurrentUser();
  return getRoomList();
}
