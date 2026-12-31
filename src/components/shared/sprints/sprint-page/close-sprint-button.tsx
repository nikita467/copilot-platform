"use client";

import { LockIcon } from "lucide-react";
import { startTransition, useActionState, useEffect, useState } from "react";

import { closeSprintAction } from "@/app/(app)/sprints/actions";
import { INITIAL_SPRINT_ACTION_STATE } from "@/app/(app)/sprints/form-state";
import { sprintHeadingId } from "@/components/shared/sprints/sprint-page/sprint-header";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { fillTemplate } from "@/lib/fill-template";
import { countLabel } from "@/lib/plural";
import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";

const t = messages.Sprints.sprint.close;

type CloseSprintButtonProps = {
  sprintId: string;
  /** Спринт уже закрыт: кнопки нет, остаётся только сообщение о результате. */
  closed: boolean;
  /** Сколько задач ещё не готово: предупреждаем до закрытия. */
  unfinished: number;
};

/** «Закрыть спринт» с подтверждением: открыть его снова нельзя. */
export function CloseSprintButton({ sprintId, closed, unfinished }: CloseSprintButtonProps) {
  const [open, setOpen] = useState(false);
  const [state, dispatch, pending] = useActionState(
    closeSprintAction.bind(null, sprintId),
    INITIAL_SPRINT_ACTION_STATE,
  );

  // Кнопка исчезла вместе с открытым спринтом: переводим фокус на заголовок, чтобы он не потерялся.
  useEffect(() => {
    if (state.message && !state.isError)
      document.getElementById(sprintHeadingId(sprintId))?.focus();
  }, [state, sprintId]);

  function confirm() {
    setOpen(false);
    startTransition(() => dispatch());
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <p
        role="status"
        className={cn("text-sm", state.isError ? "text-destructive" : "text-muted-foreground")}
      >
        {pending ? t.closing : state.message}
      </p>
      {!closed && (
        <Popover open={open} onOpenChange={(next) => setOpen(next && !pending)}>
          <PopoverTrigger
            render={<Button type="button" variant="outline" aria-disabled={pending} />}
          >
            <LockIcon aria-hidden data-icon="inline-start" />
            {t.button}
          </PopoverTrigger>
          <PopoverContent align="end" className="w-80 gap-3 p-4">
            <PopoverTitle>{t.title}</PopoverTitle>
            <p className="text-sm text-muted-foreground">
              {t.description}{" "}
              {unfinished === 0
                ? t.allDone
                : fillTemplate(t.unfinished, {
                    tasks: countLabel(unfinished, messages.Sprints.tasksCount),
                  })}
            </p>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                {t.cancel}
              </Button>
              <Button type="button" variant="destructive" onClick={confirm}>
                {t.confirm}
              </Button>
            </div>
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
}
