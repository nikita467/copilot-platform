"use client";

import { ListTodoIcon, XIcon } from "lucide-react";
import { startTransition, useActionState, useEffect, useRef, type ReactNode } from "react";

import { removeSprintTaskAction } from "@/app/(app)/sprints/actions";
import { INITIAL_SPRINT_ACTION_STATE } from "@/app/(app)/sprints/form-state";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { fillTemplate } from "@/lib/fill-template";
import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";

const t = messages.Sprints.sprint.tasks;

type SprintTaskListProps = {
  sprintId: string;
  rows: { id: string; taskId: string; title: string; summary: ReactNode }[];
  canPlan: boolean;
  actions: ReactNode;
};

/** Список с кнопками «Убрать». Подтверждения нет: задача не меняется, и её легко вернуть. */
export function SprintTaskList({ sprintId, rows, canPlan, actions }: SprintTaskListProps) {
  const [state, dispatch, pending] = useActionState(
    removeSprintTaskAction.bind(null, sprintId),
    INITIAL_SPRINT_ACTION_STATE,
  );

  const headingId = `sprint-tasks-${sprintId}`;
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Строка исчезла вместе с кнопкой: переводим фокус на заголовок, чтобы он не потерялся.
  useEffect(() => {
    if (state.message && !state.isError) headingRef.current?.focus();
  }, [state]);

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3
          ref={headingRef}
          id={headingId}
          tabIndex={-1}
          className="text-base font-semibold outline-none"
        >
          {t.title}
        </h3>
        {actions}
      </div>
      {/* Всегда в разметке, чтобы скринридер заметил появление текста. */}
      <p role="status" className={cn("text-sm", state.isError && "text-destructive")}>
        {pending ? t.removing : state.message}
      </p>
      {rows.length === 0 ? (
        <EmptyState
          icon={ListTodoIcon}
          title={t.emptyTitle}
          description={canPlan ? t.emptyPlan : t.emptyView}
        />
      ) : (
        <ul className="flex flex-col divide-y rounded-xl border bg-card text-card-foreground">
          {rows.map(({ id, taskId, title, summary }) => (
            <li key={id} className="flex items-start gap-3 p-4">
              {summary}
              {canPlan && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={fillTemplate(t.remove, { title })}
                  aria-disabled={pending}
                  onClick={() => {
                    if (!pending) startTransition(() => dispatch(taskId));
                  }}
                >
                  <XIcon aria-hidden />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
