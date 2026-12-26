"use client";

import { PencilIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { updateTaskAction } from "@/app/(app)/tasks/[id]/actions";
import { initialTaskFormState } from "@/app/(app)/tasks/task-form-state";
import { TaskForm } from "@/components/shared/tasks/task-form/task-form";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import messages from "@/messages/ru.json";
import type { CreateTaskFormValues } from "@/modules/tasks/create-task-schema";
import type { AssigneeOption } from "@/modules/tasks/service";

const t = messages.TaskCard.edit;

type EditTaskButtonProps = {
  taskId: string;
  /** Текущие поля задачи — стартовые значения формы. */
  values: CreateTaskFormValues;
  assignees: AssigneeOption[];
  /** Текст кнопки. По умолчанию «Редактировать». */
  label?: string;
  /** Подпись для скринридера, если текста кнопки мало (например, в строке списка — с названием задачи). */
  ariaLabel?: string;
};

/**
 * «Редактировать»: панель с той же формой, что и при создании. После сохранения панель
 * закрывается, фокус возвращается на кнопку, а рядом появляется «Изменения сохранены».
 */
export function EditTaskButton({
  taskId,
  values,
  assignees,
  label = t.open,
  ariaLabel,
}: EditTaskButtonProps) {
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  // В бэклоге после сохранения строка может переехать на другое место — фокус идёт за ней.
  useEffect(() => {
    if (saved) triggerRef.current?.focus();
  }, [saved]);

  const handleSaved = useCallback(() => {
    setOpen(false);
    setSaved(true);
  }, []);

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (next) setSaved(false);
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      {/* Всегда в разметке, чтобы скринридер заметил появление текста. */}
      <p role="status" className="text-sm">
        {saved ? t.saved : ""}
      </p>
      <Sheet open={open} onOpenChange={handleOpenChange}>
        <SheetTrigger
          ref={triggerRef}
          aria-label={ariaLabel}
          render={<Button type="button" variant="outline" />}
        >
          <PencilIcon aria-hidden data-icon="inline-start" />
          {label}
        </SheetTrigger>
        <SheetContent
          closeLabel={messages.TaskForm.close}
          className="gap-0 data-[side=right]:sm:max-w-md"
        >
          <SheetHeader className="pr-12">
            <SheetTitle>{t.title}</SheetTitle>
            <SheetDescription>{t.description}</SheetDescription>
          </SheetHeader>
          <TaskForm
            action={updateTaskAction.bind(null, taskId)}
            initialState={initialTaskFormState(values)}
            assignees={assignees}
            submitLabel={t.submit}
            submittingLabel={t.submitting}
            onSaved={handleSaved}
          />
        </SheetContent>
      </Sheet>
    </div>
  );
}
