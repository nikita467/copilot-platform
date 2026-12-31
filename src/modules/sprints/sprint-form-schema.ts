import { z } from "zod";

import { fillTemplate } from "@/lib/fill-template";
import messages from "@/messages/ru.json";
import {
  MAX_TASKS_PER_ADD,
  SPRINT_GOAL_MAX_LENGTH,
  SPRINT_TITLE_MAX_LENGTH,
} from "@/modules/sprints/types";

// Проверка входа раздела «Спринты». Файл без импортов базы: им пользуются и сервер, и браузер.

const e = messages.Sprints.form.errors;

/** Раньше этой даты спринтов не бывает: так отсекаем опечатки вроде 0026 года. */
const MIN_DATE = "2000-01-01";

export const SPRINT_FIELDS = ["title", "goal", "startDate", "endDate"] as const;
export type SprintField = (typeof SPRINT_FIELDS)[number];
export type SprintFormValues = Partial<Record<SprintField, string>>;
export type SprintFieldErrors = Partial<Record<SprintField, string>>;

const isoDate = z.iso
  .date({ error: e.dateInvalid })
  .refine((value) => value >= MIN_DATE, { error: e.dateInvalid });

const sprintFormSchema = z
  .object({
    title: z
      .string({ error: e.titleRequired })
      .trim()
      .min(1, { error: e.titleRequired })
      .max(SPRINT_TITLE_MAX_LENGTH, {
        error: fillTemplate(e.titleTooLong, { max: SPRINT_TITLE_MAX_LENGTH }),
      }),
    // Браузер присылает переносы как \r\n: приводим к \n, чтобы правка без изменений ею и была.
    goal: z
      .string()
      .default("")
      .transform((value) => value.replace(/\r\n/g, "\n").trim())
      .pipe(
        z.string().max(SPRINT_GOAL_MAX_LENGTH, {
          error: fillTemplate(e.goalTooLong, { max: SPRINT_GOAL_MAX_LENGTH }),
        }),
      )
      .transform((value) => (value === "" ? null : value)),
    startDate: isoDate,
    endDate: isoDate,
  })
  .refine(({ startDate, endDate }) => endDate >= startDate, {
    error: e.endBeforeStart,
    path: ["endDate"],
  });

export type SprintInput = z.infer<typeof sprintFormSchema>;

type ParseResult =
  { success: true; data: SprintInput } | { success: false; fieldErrors: SprintFieldErrors };

/** Проверяет форму и отдаёт либо чистые данные, либо по одной ошибке на поле. */
export function parseSprintForm(values: SprintFormValues): ParseResult {
  const result = sprintFormSchema.safeParse(values);
  if (result.success) return { success: true, data: result.data };
  const { fieldErrors } = z.flattenError(result.error);
  return {
    success: false,
    fieldErrors: Object.fromEntries(
      SPRINT_FIELDS.flatMap((field) => {
        const error = fieldErrors[field]?.[0];
        return error ? [[field, error]] : [];
      }),
    ),
  };
}

const idSchema = z.uuid();

/** id из адреса или из .bind в браузере. Прислать могут что угодно: всё, что не uuid, — null. */
export function parseSprintEntityId(raw: unknown): string | null {
  const result = idSchema.safeParse(raw);
  return result.success ? result.data : null;
}

/** Отмеченные задачи: хотя бы одна и только uuid. */
export const sprintTaskIdsSchema = z.array(z.uuid()).min(1).max(MAX_TASKS_PER_ADD);
