"use client";

import { startTransition, useActionState, useEffect, useId } from "react";

import type { SprintFormState } from "@/app/(app)/sprints/form-state";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SheetClose } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import messages from "@/messages/ru.json";
import { SPRINT_FIELDS, type SprintField } from "@/modules/sprints/sprint-form-schema";
import { SPRINT_GOAL_MAX_LENGTH, SPRINT_TITLE_MAX_LENGTH } from "@/modules/sprints/types";

const t = messages.Sprints.form;

type SprintFormProps = {
  action: (state: SprintFormState, formData: FormData) => Promise<SprintFormState>;
  initialState: SprintFormState;
  submitLabel: string;
  submittingLabel: string;
  /** Вызывается, когда сервер ответил «сохранено». */
  onSaved: (saved: NonNullable<SprintFormState["saved"]>) => void;
};

/**
 * Форма спринта — одна для создания и правки. Проверяет ввод сервер (noValidate).
 * Отправляем через startTransition, а не <form action>: иначе после ошибки форма очистилась бы.
 */
export function SprintForm({
  action,
  initialState,
  submitLabel,
  submittingLabel,
  onSaved,
}: SprintFormProps) {
  const [state, dispatch, pending] = useActionState(action, initialState);
  const { values, fieldErrors: errors } = state;
  // Next.js держит прошлую страницу скрытой в разметке: с постоянным id подпись досталась бы её форме.
  const formId = useId();
  const fieldId = (field: SprintField) => `${formId}-${field}`;

  // После ответа с ошибками — фокус на первое неверное поле: скринридер сразу прочитает ошибку.
  useEffect(() => {
    const invalid = SPRINT_FIELDS.find((field) => errors[field]);
    if (invalid) document.getElementById(`${formId}-${invalid}`)?.focus();
  }, [errors, formId]);

  useEffect(() => {
    if (state.saved) onSaved(state.saved);
  }, [state, onSaved]);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => dispatch(formData));
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-4 pt-1 pb-4">
        <FormField
          id={fieldId("title")}
          name="title"
          label={t.fields.title}
          error={errors.title}
          required
        >
          {(control) => (
            <Input
              {...control}
              autoFocus
              maxLength={SPRINT_TITLE_MAX_LENGTH}
              placeholder={t.placeholders.title}
              defaultValue={values.title ?? ""}
            />
          )}
        </FormField>
        <FormField
          id={fieldId("goal")}
          name="goal"
          label={t.fields.goal}
          hint={t.goalHint}
          error={errors.goal}
        >
          {(control) => (
            <Textarea
              {...control}
              rows={3}
              maxLength={SPRINT_GOAL_MAX_LENGTH}
              placeholder={t.placeholders.goal}
              defaultValue={values.goal ?? ""}
            />
          )}
        </FormField>
        {(["startDate", "endDate"] as const).map((field) => (
          <FormField
            key={field}
            id={fieldId(field)}
            name={field}
            label={t.fields[field]}
            error={errors[field]}
            required
          >
            {(control) => <Input {...control} type="date" defaultValue={values[field] ?? ""} />}
          </FormField>
        ))}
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
