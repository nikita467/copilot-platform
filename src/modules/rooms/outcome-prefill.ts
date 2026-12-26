import { fillTemplate } from "@/lib/fill-template";
import { formatHours } from "@/lib/format";
import messages from "@/messages/ru.json";
import type { EntryFormValues } from "@/modules/knowledge/entry-form-schema";
import {
  ENTRY_BODY_MAX_LENGTH,
  ENTRY_TITLE_MAX_LENGTH,
  type KnowledgeEntryType,
} from "@/modules/knowledge/types";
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

export type OutcomePrefill = { task: CreateTaskFormValues; entry: EntryFormValues };

type Draft = { taskTitle: string; entryTitle: string; body: string; type: KnowledgeEntryType };

/** Оценку в форму задачи не подставляем: её меняет только человек сам. */
function toPrefill({ taskTitle, entryTitle, body, type }: Draft): OutcomePrefill {
  return {
    task: { title: toTitle(taskTitle, TASK_TITLE_MAX_LENGTH), status: "todo" },
    entry: {
      title: toTitle(entryTitle, ENTRY_TITLE_MAX_LENGTH),
      type,
      body: body.slice(0, ENTRY_BODY_MAX_LENGTH),
    },
  };
}

type DecisionSource = {
  roomTitle: string;
  taskTitle: string;
  decision: { text: string; hours: number | null };
};

/** Решение по пункту повестки → задача с текстом решения и запись типа «Решение». */
export function prefillFromDecision({ roomTitle, taskTitle, decision }: DecisionSource) {
  const hours =
    decision.hours === null
      ? []
      : [fillTemplate(t.decisionHours, { hours: formatHours(decision.hours) })];
  const source = fillTemplate(t.sourceDecision, { room: roomTitle, task: taskTitle });
  return toPrefill({
    taskTitle: decision.text,
    entryTitle: fillTemplate(t.decisionTitle, { task: taskTitle }),
    body: [decision.text, ...hours, "", source].join("\n"),
    type: "decision",
  });
}

type CardSource = { roomTitle: string; columnTitle: string; authorName: string; text: string };

/** Карточка ретро → задача и запись типа «Договорённость» с её текстом. */
export function prefillFromCard({ roomTitle, columnTitle, authorName, text }: CardSource) {
  const source = fillTemplate(t.sourceCard, {
    room: roomTitle,
    column: columnTitle,
    author: authorName,
  });
  return toPrefill({
    taskTitle: text,
    entryTitle: text,
    body: [text, "", source].join("\n"),
    type: "agreement",
  });
}
