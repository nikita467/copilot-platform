import { z } from "zod";

import { fillTemplate } from "@/lib/fill-template";
import messages from "@/messages/ru.json";
import {
  ENTRY_BODY_MAX_LENGTH,
  ENTRY_TITLE_MAX_LENGTH,
  KNOWLEDGE_ENTRY_TYPES,
} from "@/modules/knowledge/types";

// Проверка формы записи. Файл без импортов базы: им пользуются и сервер, и браузер.

const e = messages.Knowledge.form.errors;

export const ENTRY_FIELDS = ["title", "type", "body"] as const;
export type EntryField = (typeof ENTRY_FIELDS)[number];

/** Что пришло из формы: строки как есть. */
export type EntryFormValues = Partial<Record<EntryField, string>>;
export type EntryFieldErrors = Partial<Record<EntryField, string>>;

const entryFormSchema = z.object({
  title: z
    .string({ error: e.titleRequired })
    .trim()
    .min(1, { error: e.titleRequired })
    .max(ENTRY_TITLE_MAX_LENGTH, {
      error: fillTemplate(e.titleTooLong, { max: ENTRY_TITLE_MAX_LENGTH }),
    }),
  type: z.enum(KNOWLEDGE_ENTRY_TYPES, { error: e.type }),
  body: z
    .string({ error: e.bodyRequired })
    // Форма присылает переносы строк как \r\n. Приводим к \n: иначе правка без изменений
    // выглядела бы изменением.
    .transform((value) => value.replace(/\r\n/g, "\n").trim())
    .pipe(
      z
        .string()
        .min(1, { error: e.bodyRequired })
        .max(ENTRY_BODY_MAX_LENGTH, {
          error: fillTemplate(e.bodyTooLong, { max: ENTRY_BODY_MAX_LENGTH }),
        }),
    ),
});

export type EntryInput = z.infer<typeof entryFormSchema>;

type ParseResult =
  { success: true; data: EntryInput } | { success: false; fieldErrors: EntryFieldErrors };

/** Проверяет форму и отдаёт либо чистые данные, либо по одной ошибке на поле. */
export function parseEntryForm(values: EntryFormValues): ParseResult {
  const result = entryFormSchema.safeParse(values);
  if (result.success) return { success: true, data: result.data };

  const { fieldErrors } = z.flattenError(result.error);
  return {
    success: false,
    fieldErrors: {
      title: fieldErrors.title?.[0],
      type: fieldErrors.type?.[0],
      body: fieldErrors.body?.[0],
    },
  };
}
