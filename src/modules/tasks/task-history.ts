import {
  EMPTY_VALUE,
  formatDueDate,
  formatHours,
  formatNumber,
  formatPercent,
  formatWeeks,
} from "@/lib/format";
import messages from "@/messages/ru.json";
import type { AuditEvent } from "@/modules/audit/types";
import { getTaskStatusLabel, TASK_STATUSES, type TaskStatus } from "@/modules/tasks/task-status";

// Чистые функции: событие журнала → строка истории, понятная человеку. Без базы.

const t = messages.TaskCard.history;

type FieldKey = keyof typeof t.fields;

export type HistoryChange = {
  field: string;
  /** Подпись поля: «Статус». Для неизвестного поля — его имя как есть. */
  label: string;
  before: string;
  after: string;
};

export type TaskHistoryItem = {
  id: string;
  /** Человек, который сделал изменение сам или подтвердил действие ассистента. */
  actorName: string;
  isAssistant: boolean;
  action: AuditEvent["action"];
  /** Время в ISO, чтобы его можно было отдать и в браузер. */
  createdAt: string;
  /** Для «изменено» — что именно; для «создано» и «удалено» пусто. */
  changes: HistoryChange[];
};

/** Имена участников команды по id: чтобы показать имя исполнителя, а не uuid. */
export type MemberNames = ReadonlyMap<string, string>;

const asNumber = (value: unknown): number | null => (typeof value === "number" ? value : null);

function isTaskStatus(value: unknown): value is TaskStatus {
  return (TASK_STATUSES as readonly unknown[]).includes(value);
}

function isFieldKey(field: string): field is FieldKey {
  return field in t.fields;
}

/** Значение как есть: строка — без кавычек, остальное — в виде JSON. */
function formatRaw(value: unknown): string {
  if (value === null || value === undefined || value === "") return EMPTY_VALUE;
  return typeof value === "string" ? value : JSON.stringify(value);
}

function formatAssignee(value: unknown, memberNames: MemberNames): string {
  if (value === null || value === undefined) return messages.TaskCard.unassigned;
  if (typeof value !== "string") return formatRaw(value);
  return memberNames.get(value) ?? t.removedMember;
}

/** Значение поля в том виде, в каком оно показано на карточке. */
export function formatHistoryValue(
  field: string,
  value: unknown,
  memberNames: MemberNames,
): string {
  switch (field) {
    case "assigneeId":
      return formatAssignee(value, memberNames);
    case "status":
      return isTaskStatus(value) ? getTaskStatusLabel(value) : formatRaw(value);
    case "estimateHours":
      return formatHours(asNumber(value));
    case "dueDate":
      return typeof value === "string" ? formatDueDate(value) : EMPTY_VALUE;
    case "riceReach":
    case "riceImpact":
      return formatNumber(asNumber(value));
    case "riceConfidence":
      return formatPercent(asNumber(value));
    case "riceEffort":
      return formatWeeks(asNumber(value));
    default:
      return formatRaw(value);
  }
}

function describeChanges(event: AuditEvent, memberNames: MemberNames): HistoryChange[] {
  if (event.action !== "updated" || event.before === null || event.after === null) return [];
  const { before, after } = event;
  const fields = Object.keys(after);
  // Сначала известные поля в порядке карточки, потом незнакомые — по алфавиту.
  const order = Object.keys(t.fields);
  fields.sort((a, b) => rank(order, a) - rank(order, b) || a.localeCompare(b));

  return fields.map((field) => ({
    field,
    label: isFieldKey(field) ? t.fields[field] : field,
    before: formatHistoryValue(field, before[field], memberNames),
    after: formatHistoryValue(field, after[field], memberNames),
  }));
}

function rank(order: string[], field: string): number {
  const index = order.indexOf(field);
  return index === -1 ? order.length : index;
}

/** Событие журнала → строка истории задачи. */
export function describeTaskEvent(event: AuditEvent, memberNames: MemberNames): TaskHistoryItem {
  return {
    id: event.id,
    actorName: event.actorName,
    isAssistant: event.actorType === "assistant",
    action: event.action,
    createdAt: event.createdAt.toISOString(),
    changes: describeChanges(event, memberNames),
  };
}
