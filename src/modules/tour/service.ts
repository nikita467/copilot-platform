import { can, type Actor } from "@/modules/auth/permissions";
import { knowledgeEntryExists } from "@/modules/knowledge/service";
import { roomExists } from "@/modules/rooms/service";
import { getTaskTitles } from "@/modules/tasks/service";
import type { TourTargets } from "@/modules/tour/steps";

/** «Отчёт по конверсии»: в журнале видно, что задачу предложил ассистент, а подтвердила Мария. */
export const TOUR_TASK_ID = "b0000000-0000-4000-8000-000000000002";
/** «Планирование релиза 2.0»: есть и голоса, и решение. */
export const TOUR_ROOM_ID = "a4000000-0000-4000-8000-000000000001";

/** «Разбор: оплата не проходила с первого раза»: все поля заполнены, есть отметка «Проверено». */
export const TOUR_ENTRY_ID = "a2000000-0000-4000-8000-000000000010";

/** Что покажет экскурсия. Только читает. "forbidden" — у роли нет экскурсии. */
export async function getTourTargets(actor: Actor): Promise<TourTargets | "forbidden"> {
  if (!can(actor.role, "tour.start")) return "forbidden";
  const [titles, hasRoom, hasEntry] = await Promise.all([
    getTaskTitles([TOUR_TASK_ID]),
    roomExists(TOUR_ROOM_ID),
    knowledgeEntryExists(TOUR_ENTRY_ID),
  ]);
  return {
    taskId: titles.has(TOUR_TASK_ID) ? TOUR_TASK_ID : null,
    roomId: hasRoom ? TOUR_ROOM_ID : null,
    entryId: hasEntry ? TOUR_ENTRY_ID : null,
  };
}
