import type { OutcomeWithTarget } from "@/modules/rooms/outcome-repository";
import type { OutcomeSourceKind, RoomOutcomeView } from "@/modules/rooms/types";

// Итоги комнаты для экрана: по источникам, с названием и пометкой «удалено».

/** null — у итога нет ни задачи, ни записи: такого быть не должно, показывать нечего. */
export function toOutcomeView(row: OutcomeWithTarget): RoomOutcomeView | null {
  const { outcome } = row;
  const target =
    outcome.kind === "task"
      ? { id: outcome.taskId, title: row.taskTitle, deletedAt: row.taskDeletedAt }
      : { id: outcome.knowledgeEntryId, title: row.entryTitle, deletedAt: row.entryDeletedAt };
  if (target.id === null || target.title === null) return null;
  return {
    kind: outcome.kind,
    targetId: target.id,
    title: target.title,
    deleted: target.deletedAt !== null,
  };
}

const keyOf = (kind: OutcomeSourceKind, id: string) => `${kind}:${id}`;

/** Раскладывает итоги по источникам. Возвращает функцию «итоги этого решения или карточки». */
export function groupOutcomes(
  rows: OutcomeWithTarget[],
): (kind: OutcomeSourceKind, id: string) => RoomOutcomeView[] {
  const bySource = new Map<string, RoomOutcomeView[]>();
  for (const row of rows) {
    const { agendaItemId, retroCardId } = row.outcome;
    const key =
      agendaItemId !== null
        ? keyOf("agenda_item", agendaItemId)
        : retroCardId !== null
          ? keyOf("retro_card", retroCardId)
          : null;
    const view = toOutcomeView(row);
    if (key === null || view === null) continue;
    bySource.set(key, [...(bySource.get(key) ?? []), view]);
  }
  return (kind, id) => bySource.get(keyOf(kind, id)) ?? [];
}
