import { listDecisionsSince, listOutcomesSince } from "@/modules/rooms/outcome-repository";
import { toOutcomeView } from "@/modules/rooms/outcomes";
import type { RoomResult } from "@/modules/rooms/types";

/**
 * Чем закончились комнаты с момента `since`: решения и сделанные из них задачи и записи.
 * Голосов и карточек ретро здесь нет: голоса скрыты до своего голоса, а карточки писали для
 * участников комнаты. Удалённые потом задачи и записи не показываем. Читают все роли.
 */
export async function getRoomResultsSince(since: Date): Promise<RoomResult[]> {
  const [decisions, outcomes] = await Promise.all([
    listDecisionsSince(since),
    listOutcomesSince(since),
  ]);
  const byRoom = new Map<string, RoomResult>();
  const resultOf = (room: Pick<RoomResult, "id" | "title" | "type">): RoomResult => {
    const result = byRoom.get(room.id) ?? { ...room, decisions: [], outcomes: [] };
    byRoom.set(room.id, result);
    return result;
  };

  for (const { room, taskId, taskTitle, text, hours } of decisions) {
    if (text !== null) resultOf(room).decisions.push({ taskId, taskTitle, text, hours });
  }
  for (const { room, ...row } of outcomes) {
    const view = toOutcomeView(row);
    if (view !== null && !view.deleted) resultOf(room).outcomes.push(view);
  }
  return [...byRoom.values()].sort((a, b) => a.title.localeCompare(b.title, "ru"));
}
