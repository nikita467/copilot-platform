"use client";

import { useActionState, useEffect, useRef, useState, startTransition } from "react";

import { readTaskForm, type TaskFormState } from "@/app/(app)/tasks/task-form-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { SheetClose } from "@/components/ui/sheet";
import { toLocalIsoDate } from "@/lib/date";
import messages from "@/messages/ru.json";
import { CREATE_TASK_FIELDS, previewRiceScore } from "@/modules/tasks/create-task-schema";
import type { AssigneeOption } from "@/modules/tasks/service";
import { TASK_TITLE_MAX_LENGTH } from "@/modules/tasks/task-limits";
import { getTaskStatusLabel, TASK_STATUSES } from "@/modules/tasks/task-status";

import { fieldId, FormField } from "./form-field";
import { RiceFields } from "./rice-fields";

const t = messages.TaskForm;

type TaskFormProps = {
  /** Server action: создание или редактирование. */
  action: (state: TaskFormState, formData: FormData) => Promise<TaskFormState>;
  initialState: TaskFormState;
  assignees: AssigneeOption[];
  submitLabel: string;
  submittingLabel: string;
  /** Вызывается, когда сервер ответил «сохранено». */
  onSaved?: () => void;
};

/**
 * Форма задачи — одна для создания и редактирования. Проверяет ввод сервер (noValidate),
 * ошибки показываются у полей. Отправляем сами через startTransition, а не через <form action>:
 * иначе React после ответа очистил бы форму, и человек потерял бы введённое из-за одной ошибки.
 */
export function TaskForm({
  action,
  initialState,
  assignees,
  submitLabel,
  submittingLabel,
  onSaved,
}: TaskFormProps) {
  const [state, dispatch, pending] = useActionState(action, initialState);
  const [riceScore, setRiceScore] = useState(() => previewRiceScore(state.values));
  const formRef = useRef<HTMLFormElement>(null);
  const { values, fieldErrors: errors } = state;

  // После ответа с ошибками — фокус на первое неверное поле: скринридер сразу прочитает ошибку.
  useEffect(() => {
    const first = CREATE_TASK_FIELDS.find((field) => errors[field] !== undefined);
    if (first) document.getElementById(fieldId(first))?.focus();
  }, [errors]);

  useEffect(() => {
    if (state.saved) onSaved?.();
  }, [state, onSaved]);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => dispatch(formData));
  }

  function handleInput() {
    if (formRef.current)
      setRiceScore(previewRiceScore(readTaskForm(new FormData(formRef.current))));
  }

  // В календаре нельзя выбрать прошлое. Но если у задачи срок уже прошёл, его можно оставить.
  const today = toLocalIsoDate(new Date());
  const startDueDate = initialState.values.dueDate;
  const minDueDate = startDueDate && startDueDate < today ? startDueDate : today;

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={handleSubmit}
      onInput={handleInput}
      className="flex min-h-0 flex-1 flex-col"
    >
      <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-4 pb-4">
        <FormField name="title" label={t.fields.title} error={errors.title} required>
          {(control) => (
            <Input
              {...control}
              autoFocus
              maxLength={TASK_TITLE_MAX_LENGTH}
              placeholder={t.placeholders.title}
              defaultValue={values.title ?? ""}
            />
          )}
        </FormField>

        <FormField name="assigneeId" label={t.fields.assigneeId} error={errors.assigneeId}>
          {(control) => (
            <NativeSelect {...control} className="w-full" defaultValue={values.assigneeId ?? ""}>
              <NativeSelectOption value="">{t.unassigned}</NativeSelectOption>
              {assignees.map((member) => (
                <NativeSelectOption key={member.id} value={member.id}>
                  {member.fullName}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </FormField>

        <div className="grid grid-cols-2 gap-4">
          <FormField
            name="estimateHours"
            label={t.fields.estimateHours}
            error={errors.estimateHours}
          >
            {(control) => (
              <Input {...control} inputMode="decimal" defaultValue={values.estimateHours ?? ""} />
            )}
          </FormField>

          <FormField name="dueDate" label={t.fields.dueDate} error={errors.dueDate}>
            {(control) => (
              <Input
                {...control}
                type="date"
                min={minDueDate}
                defaultValue={values.dueDate ?? ""}
              />
            )}
          </FormField>
        </div>

        <FormField name="status" label={t.fields.status} error={errors.status} required>
          {(control) => (
            <NativeSelect {...control} className="w-full" defaultValue={values.status ?? "todo"}>
              {TASK_STATUSES.map((status) => (
                <NativeSelectOption key={status} value={status}>
                  {getTaskStatusLabel(status)}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </FormField>

        <RiceFields values={values} errors={errors} score={riceScore} />

        {state.formError && (
          <p role="alert" className="text-sm text-destructive">
            {state.formError}
          </p>
        )}
      </div>

      <div className="flex justify-end gap-2 border-t border-border p-4">
        <SheetClose render={<Button type="button" variant="outline" />}>{t.cancel}</SheetClose>
        <Button type="submit" disabled={pending}>
          {pending ? submittingLabel : submitLabel}
        </Button>
      </div>
    </form>
  );
}
