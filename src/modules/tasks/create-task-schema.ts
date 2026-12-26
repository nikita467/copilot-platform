import { z } from "zod";

import messages from "@/messages/ru.json";
import { calculateRiceScore } from "@/modules/tasks/rice";
import {
  ESTIMATE_HOURS_MAX,
  RICE_CONFIDENCE_MAX,
  RICE_EFFORT_MAX,
  RICE_IMPACT_VALUES,
  RICE_REACH_MAX,
  TASK_TITLE_MAX_LENGTH,
} from "@/modules/tasks/task-limits";
import { TASK_STATUSES } from "@/modules/tasks/task-status";

// Проверка формы «Новая задача». Файл без импортов базы: им пользуются и сервер, и браузер.

const e = messages.TaskForm.errors;
const withMax = (text: string, max: number) => text.replace("{max}", String(max));

export const CREATE_TASK_FIELDS = [
  "title",
  "assigneeId",
  "estimateHours",
  "dueDate",
  "status",
  "riceReach",
  "riceImpact",
  "riceConfidence",
  "riceEffort",
] as const;
export type CreateTaskField = (typeof CREATE_TASK_FIELDS)[number];

/** Что пришло из формы: строки как есть. */
export type CreateTaskFormValues = Partial<Record<CreateTaskField, string>>;

const DECIMAL_PATTERN = /^-?\d+(\.\d+)?$/;
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Строка из поля → число. Пусто → null, «1,5» → 1.5, мусор → NaN (его отклонит схема).
 * Только цифры и одна точка: «1e3» и «0x10» числами не считаем.
 */
export function parseFormNumber(value: unknown): unknown {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") return value;
  const normalized = value.trim().replace(",", ".");
  if (normalized === "") return null;
  return DECIMAL_PATTERN.test(normalized) ? Number(normalized) : Number.NaN;
}

const blankToNull = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? null : (value ?? null);

/** Не больше одного знака после запятой. Сравнение с допуском: 0.3 * 10 даёт 2.9999…96. */
const hasOneDecimal = (value: number) => Math.abs(value * 10 - Math.round(value * 10)) < 1e-9;

/** Необязательное число: пусто → null, иначе проверка `check`; при ошибке — один понятный текст. */
function optionalNumber(message: string, check: (value: number) => boolean) {
  return z.preprocess(
    parseFormNumber,
    z.number({ error: message }).refine(check, { error: message }).nullable(),
  );
}

/** Настоящая календарная дата: 2026-02-30 не пройдёт. */
function isRealDate(value: string): boolean {
  if (!ISO_DATE_PATTERN.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

const NEW_TASK = { currentDueDate: null };

const riceShape = {
  riceReach: optionalNumber(
    e.riceReach,
    (v) => Number.isInteger(v) && v >= 0 && v <= RICE_REACH_MAX,
  ),
  riceImpact: optionalNumber(e.riceImpact, (v) =>
    (RICE_IMPACT_VALUES as readonly number[]).includes(v),
  ),
  riceConfidence: optionalNumber(
    withMax(e.riceConfidence, RICE_CONFIDENCE_MAX),
    (v) => Number.isInteger(v) && v >= 0 && v <= RICE_CONFIDENCE_MAX,
  ),
  riceEffort: optionalNumber(
    withMax(e.riceEffort, RICE_EFFORT_MAX),
    (v) => v > 0 && v <= RICE_EFFORT_MAX && hasOneDecimal(v),
  ),
};

export type TaskSchemaOptions = {
  /**
   * Срок задачи до правки. Его можно оставить, даже если он уже прошёл: иначе просроченную
   * задачу нельзя было бы отредактировать. При создании — null.
   */
  currentDueDate: string | null;
};

/**
 * Схема формы задачи. `today` — сегодняшняя дата YYYY-MM-DD: новый срок не может быть раньше.
 */
export function createTaskSchema(today: string, { currentDueDate }: TaskSchemaOptions = NEW_TASK) {
  return z.object({
    title: z
      .string({ error: e.titleRequired })
      .trim()
      .min(1, { error: e.titleRequired })
      .max(TASK_TITLE_MAX_LENGTH, { error: withMax(e.titleTooLong, TASK_TITLE_MAX_LENGTH) }),
    assigneeId: z.preprocess(blankToNull, z.uuid({ error: e.assigneeInvalid }).nullable()),
    estimateHours: optionalNumber(
      withMax(e.estimateHours, ESTIMATE_HOURS_MAX),
      (v) => v > 0 && v <= ESTIMATE_HOURS_MAX && hasOneDecimal(v),
    ),
    dueDate: z.preprocess(
      blankToNull,
      z
        .string({ error: e.dueDateInvalid })
        .refine(isRealDate, { error: e.dueDateInvalid, abort: true })
        .refine((value) => value >= today || value === currentDueDate, { error: e.dueDatePast })
        .nullable(),
    ),
    status: z.enum(TASK_STATUSES, { error: e.status }),
    ...riceShape,
  });
}

export type CreateTaskInput = z.infer<ReturnType<typeof createTaskSchema>>;

export type FieldErrors = Partial<Record<CreateTaskField, string>>;

export type ParseResult =
  { success: true; data: CreateTaskInput } | { success: false; fieldErrors: FieldErrors };

/** Проверяет форму и отдаёт либо чистые данные, либо по одной ошибке на поле. */
export function parseCreateTaskForm(
  values: CreateTaskFormValues,
  today: string,
  options: TaskSchemaOptions = NEW_TASK,
): ParseResult {
  const result = createTaskSchema(today, options).safeParse(values);
  if (result.success) return { success: true, data: result.data };

  const fieldErrors: FieldErrors = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0];
    if (isCreateTaskField(field) && fieldErrors[field] === undefined) {
      fieldErrors[field] = issue.message;
    }
  }
  return { success: false, fieldErrors };
}

function isCreateTaskField(value: unknown): value is CreateTaskField {
  return (CREATE_TASK_FIELDS as readonly unknown[]).includes(value);
}

const riceSchema = z.object(riceShape);

/**
 * RICE для подсказки в форме, пока человек печатает. Если хоть одно поле пустое или
 * заполнено неверно — null: показываем «—», а не число из ошибочных данных.
 */
export function previewRiceScore(values: CreateTaskFormValues): number | null {
  const result = riceSchema.safeParse(values);
  if (!result.success) return null;
  const { riceReach, riceImpact, riceConfidence, riceEffort } = result.data;
  return calculateRiceScore({
    reach: riceReach,
    impact: riceImpact,
    confidence: riceConfidence,
    effort: riceEffort,
  });
}

/** Быстрая смена статуса на карточке: только один из статусов базы, «Просрочено» нельзя. */
export const statusChangeSchema = z.object({ status: z.enum(TASK_STATUSES, { error: e.status }) });

/** Поля задачи, из которых строится форма редактирования. */
export type TaskFormSource = {
  title: string;
  assigneeId: string | null;
  estimateHours: number | null;
  dueDate: string | null;
  status: CreateTaskInput["status"];
  riceReach: number | null;
  riceImpact: number | null;
  riceConfidence: number | null;
  riceEffort: number | null;
};

/** Число для поля формы: с запятой, как его пишут по-русски. Пусто — пустая строка. */
const toFieldNumber = (value: number | null) =>
  value === null ? "" : String(value).replace(".", ",");

/** Текущие поля задачи → стартовые значения формы редактирования. */
export function toTaskFormValues(task: TaskFormSource): CreateTaskFormValues {
  return {
    title: task.title,
    assigneeId: task.assigneeId ?? "",
    estimateHours: toFieldNumber(task.estimateHours),
    dueDate: task.dueDate ?? "",
    status: task.status,
    riceReach: toFieldNumber(task.riceReach),
    // Влияние выбирается из списка, где значения записаны с точкой: «0.25».
    riceImpact: task.riceImpact === null ? "" : String(task.riceImpact),
    riceConfidence: toFieldNumber(task.riceConfidence),
    riceEffort: toFieldNumber(task.riceEffort),
  };
}
