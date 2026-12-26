"use client";

import { PlusIcon } from "lucide-react";
import { useCallback, useState } from "react";

import { createTaskAction, loadAssigneeOptionsAction } from "@/app/(app)/tasks/actions";
import {
  INITIAL_CREATE_TASK_STATE,
  initialTaskFormState,
  type TaskFormState,
} from "@/app/(app)/tasks/task-form-state";
import { ErrorState } from "@/components/shared/error-state";
import { FormSkeleton } from "@/components/shared/skeletons";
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

import { TaskForm } from "@/components/shared/tasks/task-form/task-form";

const t = messages.TaskForm;

type Assignees =
  { status: "loading" } | { status: "error" } | { status: "ready"; options: AssigneeOption[] };

/**
 * Форма со своим действием: например, «задача из итогов комнаты». Задача создаётся всё равно
 * только после «Создать»; после сохранения панель закрывается и вызывается onSaved.
 */
export type CustomTaskForm = {
  action: (state: TaskFormState, formData: FormData) => Promise<TaskFormState>;
  initialValues: CreateTaskFormValues;
  title: string;
  description: string;
  submitLabel: string;
  submittingLabel: string;
  onSaved: () => void;
};

type NewTaskButtonProps = {
  /** Своя подпись, если кнопка стоит не в шапке. Такая кнопка не главная на экране. */
  label?: string;
  /** Название, которое уже будет в форме. Человек может его изменить. */
  initialTitle?: string;
  /** id текста, к которому относится кнопка: скринридер прочитает его вместе с подписью. */
  describedBy?: string;
  form?: CustomTaskForm;
};

/** Открывает панель с формой новой задачи. Без свойств — «Новая задача» в шапке. */
export function NewTaskButton({ label, initialTitle, describedBy, form }: NewTaskButtonProps) {
  const [open, setOpen] = useState(false);
  const [assignees, setAssignees] = useState<Assignees>({ status: "loading" });
  const onSaved = form?.onSaved;
  // Стабильная ссылка: форма зовёт onSaved из эффекта и не должна делать это повторно.
  const handleSaved = useCallback(() => {
    setOpen(false);
    onSaved?.();
  }, [onSaved]);

  async function loadAssignees() {
    setAssignees({ status: "loading" });
    try {
      setAssignees({ status: "ready", options: await loadAssigneeOptionsAction() });
    } catch (error) {
      console.error(error);
      setAssignees({ status: "error" });
    }
  }

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (next) void loadAssignees();
  }

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetTrigger
        render={
          <Button
            type="button"
            variant={label ? "outline" : "default"}
            size={form ? "sm" : "default"}
            aria-label={label ?? t.openButton}
            aria-describedby={describedBy}
          />
        }
      >
        <PlusIcon aria-hidden data-icon="inline-start" />
        <span className={label ? undefined : "hidden sm:inline"}>{label ?? t.openButton}</span>
      </SheetTrigger>
      <SheetContent closeLabel={t.close} className="gap-0 data-[side=right]:sm:max-w-md">
        <SheetHeader className="pr-12">
          <SheetTitle>{form?.title ?? t.title}</SheetTitle>
          <SheetDescription>{form?.description ?? t.description}</SheetDescription>
        </SheetHeader>
        <SheetBody
          assignees={assignees}
          initialTitle={initialTitle}
          form={form && { ...form, onSaved: handleSaved }}
          onRetry={() => void loadAssignees()}
        />
      </SheetContent>
    </Sheet>
  );
}

type SheetBodyProps = {
  assignees: Assignees;
  initialTitle?: string;
  form?: CustomTaskForm;
  onRetry: () => void;
};

function initialState(initialTitle?: string, form?: CustomTaskForm): TaskFormState {
  if (form) return initialTaskFormState(form.initialValues);
  return initialTitle
    ? initialTaskFormState({ status: "todo", title: initialTitle })
    : INITIAL_CREATE_TASK_STATE;
}

function SheetBody({ assignees, initialTitle, form, onRetry }: SheetBodyProps) {
  if (assignees.status === "loading") {
    return <FormSkeleton fields={6} className="px-4" />;
  }
  if (assignees.status === "error") {
    return (
      <div className="px-4">
        <ErrorState
          title={t.loadErrorTitle}
          description={t.loadErrorDescription}
          onRetry={onRetry}
        />
      </div>
    );
  }
  return (
    <>
      {assignees.options.length === 0 && (
        <div className="mx-4 mb-4 rounded-lg border border-dashed border-border p-3 text-sm">
          <p className="font-medium">{t.emptyTeamTitle}</p>
          <p className="text-muted-foreground">{t.emptyTeamDescription}</p>
        </div>
      )}
      <TaskForm
        action={form?.action ?? createTaskAction}
        initialState={initialState(initialTitle, form)}
        assignees={assignees.options}
        submitLabel={form?.submitLabel ?? t.submit}
        submittingLabel={form?.submittingLabel ?? t.submitting}
        onSaved={form?.onSaved}
      />
    </>
  );
}
