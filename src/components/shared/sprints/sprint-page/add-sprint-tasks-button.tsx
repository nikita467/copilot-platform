"use client";

import { PlusIcon } from "lucide-react";
import { startTransition, useActionState, useState } from "react";

import { addSprintTasksAction } from "@/app/(app)/sprints/actions";
import {
  INITIAL_SPRINT_ACTION_STATE,
  type SprintActionState,
} from "@/app/(app)/sprints/form-state";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { formatHours } from "@/lib/format";
import messages from "@/messages/ru.json";
import type { SprintCandidate } from "@/modules/sprints/types";

const t = messages.Sprints.sprint.add;
const UNASSIGNED = messages.Sprints.sprint.tasks.unassigned;

const CHECKBOX =
  "mt-0.5 size-4 shrink-0 rounded-sm accent-primary outline-none focus-visible:ring-3 focus-visible:ring-ring";

function CandidateFieldset({ tasks }: { tasks: SprintCandidate[] }) {
  if (tasks.length === 0) return <p className="text-sm text-muted-foreground">{t.empty}</p>;
  return (
    <fieldset>
      <legend className="sr-only">{t.legend}</legend>
      <ul className="flex flex-col gap-3">
        {tasks.map((task) => (
          <li key={task.id}>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" name="taskIds" value={task.id} className={CHECKBOX} />
              <span className="flex min-w-0 flex-col gap-1">
                <span className="break-words">{task.title}</span>
                <span className="text-xs text-muted-foreground">
                  {task.assigneeName ?? UNASSIGNED}
                  <span aria-hidden> · </span>
                  {task.estimateHours === null ? t.noEstimate : formatHours(task.estimateHours)}
                </span>
              </span>
            </label>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}

type AddSprintTasksButtonProps = { sprintId: string; tasks: SprintCandidate[] };

/** «Добавить задачи»: панель с флажками, можно отметить сразу несколько. */
export function AddSprintTasksButton({ sprintId, tasks }: AddSprintTasksButtonProps) {
  const [open, setOpen] = useState(false);
  const [state, dispatch, pending] = useActionState(
    async (previous: SprintActionState, formData: FormData | null) => {
      // null — панель открыли заново: прошлый ответ уже ни к чему.
      if (formData === null) return INITIAL_SPRINT_ACTION_STATE;
      const next = await addSprintTasksAction(sprintId, previous, formData);
      if (!next.isError) setOpen(false);
      return next;
    },
    INITIAL_SPRINT_ACTION_STATE,
  );

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (next) startTransition(() => dispatch(null));
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => dispatch(formData));
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* Всегда в разметке, чтобы скринридер заметил появление текста. */}
      <p role="status" className="text-sm text-muted-foreground">
        {state.isError ? "" : state.message}
      </p>
      <Sheet open={open} onOpenChange={handleOpenChange}>
        <SheetTrigger render={<Button type="button" />}>
          <PlusIcon aria-hidden data-icon="inline-start" />
          {t.button}
        </SheetTrigger>
        <SheetContent closeLabel={t.close} className="gap-0 data-[side=right]:sm:max-w-md">
          <SheetHeader className="pr-12">
            <SheetTitle>{t.title}</SheetTitle>
            <SheetDescription>{t.description}</SheetDescription>
          </SheetHeader>
          <form noValidate onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
            <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-4 pt-1 pb-4">
              <CandidateFieldset tasks={tasks} />
              {state.isError && (
                <p role="alert" className="text-sm text-destructive">
                  {state.message}
                </p>
              )}
            </div>
            <div className="flex justify-end gap-2 border-t border-border p-4">
              <SheetClose render={<Button type="button" variant="outline" />}>
                {t.cancel}
              </SheetClose>
              {tasks.length > 0 && (
                <Button type="submit" disabled={pending}>
                  {pending ? t.submitting : t.submit}
                </Button>
              )}
            </div>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}
