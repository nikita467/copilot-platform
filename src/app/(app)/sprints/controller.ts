import { io } from "next/cache";

import { getCurrentUser } from "@/lib/current-member";
import { toLocalIsoDate } from "@/lib/date";
import { getSprintList } from "@/modules/sprints/service";
import type { SprintListItem } from "@/modules/sprints/types";

// Контроллер раздела «Спринты» для страниц: зовёт сервис. В базу не ходит.

export async function loadSprints(): Promise<SprintListItem[]> {
  // «Сегодня» берём только во время настоящего запроса: в заготовке страницы дата устарела бы.
  await io();
  await getCurrentUser();
  return getSprintList(toLocalIsoDate(new Date()));
}
