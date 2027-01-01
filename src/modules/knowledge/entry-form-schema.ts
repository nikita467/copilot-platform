import { z } from "zod";

import { fillTemplate } from "@/lib/fill-template";
import messages from "@/messages/ru.json";
import {
  CASE_FIELD_MAX_LENGTH,
  CASE_FIELDS,
  CASE_TYPE,
  ENTRY_BODY_MAX_LENGTH,
  ENTRY_TITLE_MAX_LENGTH,
  type EntryContent,
  KNOWLEDGE_ENTRY_TYPES,
} from "@/modules/knowledge/types";

// Проверка формы записи. Файл без импортов базы: им пользуются и сервер, и браузер.

const e = messages.Knowledge.form.errors;

export const ENTRY_FIELDS = ["title", "type", "body", ...CASE_FIELDS] as const;
export type EntryField = (typeof ENTRY_FIELDS)[number];

/** Что пришло из формы: строки как есть. */
export type EntryFormValues = Partial<Record<EntryField, string>>;
export type EntryFieldErrors = Partial<Record<EntryField, string>>;

const headSchema = z.object({
  title: z
    .string({ error: e.titleRequired })
    .trim()
    .min(1, { error: e.titleRequired })
    .max(ENTRY_TITLE_MAX_LENGTH, {
      error: fillTemplate(e.titleTooLong, { max: ENTRY_TITLE_MAX_LENGTH }),
    }),
  type: z.enum(KNOWLEDGE_ENTRY_TYPES, { error: e.type }),
});

/**
 * Длинный текст. Форма присылает переносы строк как \r\n. Приводим к \n: иначе правка
 * без изменений выглядела бы изменением.
 */
const longText = (required: string, max: number) =>
  z
    .string({ error: required })
    .transform((value) => value.replace(/\r\n/g, "\n").trim())
    .pipe(z.string().max(max, { error: fillTemplate(e.bodyTooLong, { max }) }));

const requiredText = (required: string, max: number) =>
  longText(required, max).pipe(z.string().min(1, { error: required }));

/** Поля нет или оно пустое — null: «ещё не заполнено», а не пустая строка. */
const optionalText = (max: number) =>
  longText("", max)
    .optional()
    .transform((value) => value || null);

const textSchema = z.object({ body: requiredText(e.bodyRequired, ENTRY_BODY_MAX_LENGTH) });

const caseSchema = z.object({
  problem: requiredText(e.problemRequired, CASE_FIELD_MAX_LENGTH),
  actions: optionalText(CASE_FIELD_MAX_LENGTH),
  result: optionalText(CASE_FIELD_MAX_LENGTH),
});

export type EntryInput = { title: string } & EntryContent;

type ParseResult =
  { success: true; data: EntryInput } | { success: false; fieldErrors: EntryFieldErrors };

/** По одной ошибке на поле. */
function toFieldErrors(...errors: (z.ZodError | undefined)[]): EntryFieldErrors {
  const issues = errors.flatMap((error) => error?.issues ?? []);
  return Object.fromEntries(issues.toReversed().map(({ path, message }) => [path[0], message]));
}

/**
 * Проверяет форму и отдаёт либо чистые данные, либо по одной ошибке на поле.
 * Поля чужого типа отбрасываются: форма присылает и те, что сейчас скрыты.
 */
export function parseEntryForm(values: EntryFormValues): ParseResult {
  const head = headSchema.safeParse(values);
  if (values.type === CASE_TYPE) {
    const content = caseSchema.safeParse(values);
    return head.success && content.success
      ? { success: true, data: { title: head.data.title, type: CASE_TYPE, ...content.data } }
      : { success: false, fieldErrors: toFieldErrors(head.error, content.error) };
  }
  const content = textSchema.safeParse(values);
  return head.success && head.data.type !== CASE_TYPE && content.success
    ? { success: true, data: { title: head.data.title, type: head.data.type, ...content.data } }
    : { success: false, fieldErrors: toFieldErrors(head.error, content.error) };
}

/** Поля формы из записи: ими заполняется правка. */
export const toEntryFormValues = (entry: { title: string } & EntryContent): EntryFormValues =>
  entry.type === CASE_TYPE
    ? {
        title: entry.title,
        type: entry.type,
        problem: entry.problem,
        actions: entry.actions ?? "",
        result: entry.result ?? "",
      }
    : { title: entry.title, type: entry.type, body: entry.body };
