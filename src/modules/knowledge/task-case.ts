import { fillTemplate } from "@/lib/fill-template";
import messages from "@/messages/ru.json";
import type { EntryFormValues } from "@/modules/knowledge/entry-form-schema";
import { toExcerpt } from "@/modules/knowledge/excerpt";
import { CASE_TYPE, ENTRY_TITLE_MAX_LENGTH } from "@/modules/knowledge/types";

// Разбор закрытой задачи (ADR 0025). Файл без импортов базы: им пользуется и браузер.

const t = messages.TaskCard.case;

/** Ссылка на разбор со страницы задачи. */
export type TaskCaseView = { id: string; title: string };

/** Чем заполнить форму. «Проблему» не выдумываем: в задаче её нет, её напишет человек. */
export const toTaskCaseDraft = (task: string): EntryFormValues => ({
  title: toExcerpt(fillTemplate(t.draftTitle, { task }), ENTRY_TITLE_MAX_LENGTH - 1),
  type: CASE_TYPE,
  actions: fillTemplate(t.draftActions, { task }),
});
