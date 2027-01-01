"use client";

import { FileSearchIcon } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useId, useState } from "react";

import { initialEntryFormState, type EntryFormState } from "@/app/(app)/knowledge/form-state";
import { createTaskCaseAction } from "@/app/(app)/tasks/[id]/case-actions";
import { EntrySheet } from "@/components/shared/knowledge/entry-sheet";
import messages from "@/messages/ru.json";
import { toTaskCaseDraft, type TaskCaseView } from "@/modules/knowledge/task-case";
import { CASE_TYPE } from "@/modules/knowledge/types";

const t = messages.TaskCard.case;
const ONLY_CASE = [CASE_TYPE] as const;

const linkId = (caseId: string) => `task-case-${caseId}`;

type TaskCasesProps = {
  taskId: string;
  taskTitle: string;
  cases: TaskCaseView[];
  /** Задача закрыта, разбора ещё нет, и роль позволяет его сделать. */
  canCreate: boolean;
};

/** Разбор задачи: ссылка на готовый или кнопка с заполненной формой. Иначе блока нет. */
export function TaskCases({ taskId, taskTitle, cases, canCreate }: TaskCasesProps) {
  const headingId = useId();
  const [createdId, setCreatedId] = useState<string | null>(null);
  const onSaved = useCallback((id: string) => setCreatedId(id), []);

  // Новая ссылка приходит вместе с ответом, и форма исчезает раньше, чем успевает вызвать onSaved.
  // Поэтому об успехе узнаём из самого ответа.
  async function create(previous: EntryFormState, formData: FormData): Promise<EntryFormState> {
    const next = await createTaskCaseAction(taskId, previous, formData);
    if (next.savedId !== null) setCreatedId(next.savedId);
    return next;
  }

  // Кнопка исчезает, на её месте появляется ссылка: переводим фокус на неё, когда она придёт.
  useEffect(() => {
    if (createdId !== null && cases.some(({ id }) => id === createdId)) {
      document.getElementById(linkId(createdId))?.focus();
    }
  }, [createdId, cases]);

  if (cases.length === 0 && !canCreate) return null;

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-3 rounded-xl border bg-card p-6 text-card-foreground"
    >
      <h3 id={headingId} className="font-medium">
        {t.title}
      </h3>
      {cases.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {cases.map(({ id, title }) => (
            <li key={id}>
              <Link
                id={linkId(id)}
                href={`/knowledge/${id}`}
                className="rounded-sm text-sm break-words underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring"
              >
                {title}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <p className="text-sm text-muted-foreground">{t.hint}</p>
          <EntrySheet
            label={t.create}
            icon={FileSearchIcon}
            title={t.sheetTitle}
            description={t.sheetDescription}
            action={create}
            initialState={initialEntryFormState(toTaskCaseDraft(taskTitle))}
            types={ONLY_CASE}
            submitLabel={messages.Knowledge.form.createSubmit}
            onSaved={onSaved}
          />
        </div>
      )}
      {/* Всегда в разметке, чтобы скринридер заметил появление текста. */}
      <p role="status" className="sr-only">
        {createdId === null ? "" : t.created}
      </p>
    </section>
  );
}
