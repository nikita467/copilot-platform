"use client";

import { BookOpenIcon, FileSearchIcon, ListTodoIcon } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { initialEntryFormState, type EntryFormState } from "@/app/(app)/knowledge/form-state";
import { convertToEntryAction, convertToTaskAction } from "@/app/(app)/rooms/[id]/outcome-actions";
import type { TaskFormState } from "@/app/(app)/tasks/task-form-state";
import { EntrySheet } from "@/components/shared/knowledge/entry-sheet";
import { NewTaskButton } from "@/components/shared/tasks/new-task/new-task-button";
import { fillTemplate } from "@/lib/fill-template";
import messages from "@/messages/ru.json";
import { CASE_TYPE } from "@/modules/knowledge/types";
import type { OutcomePrefill } from "@/modules/rooms/outcome-prefill";
import type { OutcomeSourceKind, RoomOutcomeKind, RoomOutcomeView } from "@/modules/rooms/types";

const t = messages.Rooms.room.outcomes;
const ONLY_CASE = [CASE_TYPE] as const;

const LINK =
  "inline-flex items-center gap-1 rounded-sm text-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring";

type RoomOutcomesProps = {
  roomId: string;
  source: { kind: OutcomeSourceKind; id: string };
  /** id текста решения или карточки: кнопки и ссылки относятся к нему. */
  describedBy: string;
  outcomes: RoomOutcomeView[];
  /** Участник комнаты: может оформить итог. В закрытой комнате тоже. */
  canConvert: boolean;
  prefill: OutcomePrefill;
  /** Итоговая оценка решения — подсказка в форме задачи. Сама в оценку не подставляется. */
  hoursHint?: string;
};

const linkId = (sourceId: string, kind: RoomOutcomeKind) => `outcome-${sourceId}-${kind}`;

function OutcomeLink({ outcome, id }: { outcome: RoomOutcomeView; id: string }) {
  const isTask = outcome.kind === "task";
  const Icon = isTask ? ListTodoIcon : BookOpenIcon;
  if (outcome.deleted) {
    const text = isTask ? t.taskDeleted : t.entryDeleted;
    return (
      <span className="text-sm text-muted-foreground">
        {fillTemplate(text, { title: outcome.title })}
      </span>
    );
  }
  const href = isTask ? `/tasks/${outcome.targetId}` : `/knowledge/${outcome.targetId}`;
  return (
    <Link id={id} href={href} className={LINK}>
      <Icon aria-hidden className="size-3.5 shrink-0" />
      <span className="break-words">
        {fillTemplate(isTask ? t.taskLink : t.entryLink, { title: outcome.title })}
      </span>
    </Link>
  );
}

/**
 * Что сделано из решения или карточки, и кнопки «В задачу», «В базу знаний», «Сделать разбор».
 * Разбор — тоже запись, а запись из одного источника одна: сделали любую — уходят обе кнопки.
 * Кнопка открывает обычную форму, заполненную из текста: создаёт только человек, нажав «Создать».
 */
export function RoomOutcomes({
  roomId,
  source,
  describedBy,
  outcomes,
  canConvert,
  prefill,
  hoursHint,
}: RoomOutcomesProps) {
  const [created, setCreated] = useState<RoomOutcomeKind | null>(null);
  const has = (kind: RoomOutcomeKind) => outcomes.some((outcome) => outcome.kind === kind);

  // Кнопка исчезает, на её месте появляется ссылка: переводим фокус на неё, когда она придёт.
  useEffect(() => {
    if (created && outcomes.some((outcome) => outcome.kind === created)) {
      document.getElementById(linkId(source.id, created))?.focus();
    }
  }, [created, outcomes, source.id]);

  const onTaskSaved = useCallback(() => setCreated("task"), []);
  const onEntrySaved = useCallback(() => setCreated("knowledge_entry"), []);

  // Новая ссылка приходит вместе с ответом, и форма исчезает раньше, чем успевает вызвать onSaved.
  // Поэтому об успехе узнаём из самого ответа.
  async function createTask(previous: TaskFormState, formData: FormData): Promise<TaskFormState> {
    const next = await convertToTaskAction(roomId, source.kind, source.id, previous, formData);
    if (next.saved) setCreated("task");
    return next;
  }
  async function createEntry(
    previous: EntryFormState,
    formData: FormData,
  ): Promise<EntryFormState> {
    const next = await convertToEntryAction(roomId, source.kind, source.id, previous, formData);
    if (next.savedId !== null) setCreated("knowledge_entry");
    return next;
  }

  const description = hoursHint ? `${t.sheetDescription} ${hoursHint}` : t.sheetDescription;
  const showTaskButton = canConvert && !has("task");
  const showEntryButton = canConvert && !has("knowledge_entry");
  if (outcomes.length === 0 && !showTaskButton && !showEntryButton) return null;

  return (
    <div role="group" aria-label={t.label} className="flex flex-col gap-2">
      {outcomes.length > 0 && (
        <ul className="flex flex-col gap-1">
          {outcomes.map((outcome) => (
            <li key={outcome.kind}>
              <OutcomeLink outcome={outcome} id={linkId(source.id, outcome.kind)} />
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        {showTaskButton && (
          <NewTaskButton
            label={t.toTask}
            describedBy={describedBy}
            form={{
              action: createTask,
              initialValues: prefill.task,
              title: t.taskSheetTitle,
              description,
              submitLabel: t.taskSubmit,
              submittingLabel: t.taskSubmitting,
              onSaved: onTaskSaved,
            }}
          />
        )}
        {showEntryButton && (
          <EntrySheet
            label={t.toEntry}
            icon={BookOpenIcon}
            size="sm"
            describedBy={describedBy}
            title={t.entrySheetTitle}
            description={t.sheetDescription}
            action={createEntry}
            initialState={initialEntryFormState(prefill.entry)}
            submitLabel={t.entrySubmit}
            onSaved={onEntrySaved}
          />
        )}
        {showEntryButton && prefill.case && (
          <EntrySheet
            label={t.toCase}
            icon={FileSearchIcon}
            size="sm"
            describedBy={describedBy}
            title={t.caseSheetTitle}
            description={t.caseSheetDescription}
            action={createEntry}
            initialState={initialEntryFormState(prefill.case)}
            types={ONLY_CASE}
            submitLabel={t.entrySubmit}
            onSaved={onEntrySaved}
          />
        )}
      </div>
      {/* Всегда в разметке, чтобы скринридер заметил появление текста. */}
      <p role="status" className="sr-only">
        {created === "task" ? t.taskCreated : created === "knowledge_entry" ? t.entryCreated : ""}
      </p>
    </div>
  );
}
