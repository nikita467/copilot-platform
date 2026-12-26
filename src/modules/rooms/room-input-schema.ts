import { z } from "zod";

import { fillTemplate } from "@/lib/fill-template";
import messages from "@/messages/ru.json";
import {
  DECISION_HOURS_MAX,
  DECISION_MAX_LENGTH,
  RETRO_CARD_MAX_LENGTH,
  RETRO_COLUMNS,
  VOTE_SCALE_HOURS,
} from "@/modules/rooms/types";

// Проверка входа на странице комнаты: id из адреса, голос, задача для повестки и решение.
// Файл без импортов базы: им пользуются и сервер, и браузер.

const e = messages.Rooms.room.errors;

/** Шаг итоговой оценки в решении: полчаса. */
export const DECISION_HOURS_STEP = 0.5;

const idSchema = z.uuid();

/** id из адреса или из .bind в браузере. Прислать могут что угодно: всё, что не uuid, — null. */
export function parseRoomEntityId(raw: unknown): string | null {
  const result = idSchema.safeParse(raw);
  return result.success ? result.data : null;
}

/** Голос: только значение со шкалы. Из формы приходит строкой. */
export const voteSchema = z.object({
  hours: z.coerce.number<unknown>().pipe(z.literal([...VOTE_SCALE_HOURS], { error: e.vote })),
});

export const agendaTaskSchema = z.object({ taskId: z.uuid({ error: e.task }) });

const isBlank = (value: unknown) =>
  value === undefined || value === null || (typeof value === "string" && value.trim() === "");

const decisionSchema = z.object({
  text: z
    .string({ error: e.decisionRequired })
    .trim()
    .min(1, { error: e.decisionRequired })
    .max(DECISION_MAX_LENGTH, {
      error: fillTemplate(e.decisionTooLong, { max: DECISION_MAX_LENGTH }),
    }),
  // Пустое поле — решение без оценки (например, «переносим в следующий релиз»).
  hours: z.preprocess(
    (value) => (isBlank(value) ? null : value),
    z.coerce
      .number({ error: e.hours })
      .min(DECISION_HOURS_STEP, { error: e.hours })
      .max(DECISION_HOURS_MAX, { error: e.hours })
      .multipleOf(DECISION_HOURS_STEP, { error: e.hours })
      .nullable(),
  ),
});

export type DecisionFormValues = { text?: string; hours?: string };
export type DecisionFieldErrors = Partial<Record<keyof DecisionFormValues, string>>;
export type DecisionData = z.infer<typeof decisionSchema>;

type ParseResult =
  { success: true; data: DecisionData } | { success: false; fieldErrors: DecisionFieldErrors };

/** Текст карточки ретро. Переносы \r\n из формы приводим к \n, чтобы правка без изменений ею и была. */
export const retroCardTextSchema = z
  .string({ error: e.cardRequired })
  .transform((value) => value.replace(/\r\n/g, "\n").trim())
  .pipe(
    z
      .string()
      .min(1, { error: e.cardRequired })
      .max(RETRO_CARD_MAX_LENGTH, {
        error: fillTemplate(e.cardTooLong, { max: RETRO_CARD_MAX_LENGTH }),
      }),
  );

/** Новая карточка: колонка (из скрытого поля формы) и текст. */
export const newRetroCardSchema = z.object({
  column: z.enum(RETRO_COLUMNS, { error: e.column }),
  text: retroCardTextSchema,
});

/** Проверяет форму решения и отдаёт либо чистые данные, либо по одной ошибке на поле. */
export function parseDecisionForm(values: DecisionFormValues): ParseResult {
  const result = decisionSchema.safeParse(values);
  if (result.success) return { success: true, data: result.data };

  const { fieldErrors } = z.flattenError(result.error);
  return {
    success: false,
    fieldErrors: { text: fieldErrors.text?.[0], hours: fieldErrors.hours?.[0] },
  };
}
