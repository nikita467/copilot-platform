import { fillTemplate } from "@/lib/fill-template";
import { formatHours } from "@/lib/format";
import messages from "@/messages/ru.json";
import type { EntryFormValues } from "@/modules/knowledge/entry-form-schema";
import {
  CASE_FIELD_MAX_LENGTH,
  CASE_TYPE,
  ENTRY_BODY_MAX_LENGTH,
  ENTRY_TITLE_MAX_LENGTH,
  type KnowledgeEntryType,
} from "@/modules/knowledge/types";
import type { RetroColumn } from "@/modules/rooms/types";
import type { CreateTaskFormValues } from "@/modules/tasks/create-task-schema";
import { TASK_TITLE_MAX_LENGTH } from "@/modules/tasks/task-limits";

// Чем заполнить формы задачи и записи, когда их делают из итогов комнаты (ADR 0011).
// Это только черновик: человек видит поля, правит их и сам нажимает «Создать».
// Файл без импортов базы: им пользуются компоненты в браузере.

const t = messages.Rooms.room.outcomes;

/** Первая непустая строка, не длиннее `max`. Обрезанное заканчивается многоточием. */
export function toTitle(text: string, max: number): string {
  const firstLine = text.split("\n").find((part) => part.trim() !== "");
  const line = firstLine?.trim() ?? "";
  return line.length <= max ? line : `${line.slice(0, max - 1).trimEnd()}…`;
}

export type OutcomePrefill = {
  task: CreateTaskFormValues;
  entry: EntryFormValues;
  /** null — разбирать нечего: например, карточка из колонки «Что прошло хорошо». */
  case: EntryFormValues | null;
};

type Draft = { taskTitle: string; entryTitle: string; body: string; type: KnowledgeEntryType };

/** Оценку в форму задачи не подставляем: её меняет только человек сам. */
function toPrefill({ taskTitle, entryTitle, body, type }: Draft): Omit<OutcomePrefill, "case"> {
  return {
    task: { title: toTitle(taskTitle, TASK_TITLE_MAX_LENGTH), status: "todo" },
    entry: {
      title: toTitle(entryTitle, ENTRY_TITLE_MAX_LENGTH),
      type,
      body: body.slice(0, ENTRY_BODY_MAX_LENGTH),
    },
  };
}

/** Разбор с одним известным полем: остальные человек допишет сам, выдумывать их нельзя (ADR 0025). */
const toCase = (about: string, field: "problem" | "actions", text: string): EntryFormValues => ({
  title: toTitle(fillTemplate(t.caseTitle, { text: about }), ENTRY_TITLE_MAX_LENGTH),
  type: CASE_TYPE,
  [field]: text.slice(0, CASE_FIELD_MAX_LENGTH),
});

type DecisionSource = {
  roomTitle: string;
  taskTitle: string;
  decision: { text: string; hours: number | null };
};

/**
 * Решение по пункту повестки → задача с текстом решения, запись типа «Решение» и разбор,
 * где решение — это «Что сделали».
 */
export function prefillFromDecision({
  roomTitle,
  taskTitle,
  decision,
}: DecisionSource): OutcomePrefill {
  const hours =
    decision.hours === null
      ? []
      : [fillTemplate(t.decisionHours, { hours: formatHours(decision.hours) })];
  const source = fillTemplate(t.sourceDecision, { room: roomTitle, task: taskTitle });
  const actions = fillTemplate(t.caseActions, { decision: decision.text });
  return {
    ...toPrefill({
      taskTitle: decision.text,
      entryTitle: fillTemplate(t.decisionTitle, { task: taskTitle }),
      body: [decision.text, ...hours, "", source].join("\n"),
      type: "decision",
    }),
    case: toCase(taskTitle, "actions", [actions, "", source].join("\n")),
  };
}

type CardSource = { roomTitle: string; column: RetroColumn; authorName: string; text: string };

/**
 * Карточка ретро → задача и запись типа «Договорённость» с её текстом.
 * «Что не получилось» — ещё и разбор, где карточка — это «Проблема».
 */
export function prefillFromCard({
  roomTitle,
  column,
  authorName,
  text,
}: CardSource): OutcomePrefill {
  const source = fillTemplate(t.sourceCard, {
    room: roomTitle,
    column: messages.Rooms.room.retro.columns[column],
    author: authorName,
  });
  const body = [text, "", source].join("\n");
  return {
    ...toPrefill({ taskTitle: text, entryTitle: text, body, type: "agreement" }),
    case: column === "went_wrong" ? toCase(text, "problem", body) : null,
  };
}
