"use client";

import { startTransition, useActionState, useEffect } from "react";

import type { EntryFormState } from "@/app/(app)/knowledge/form-state";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { SheetClose } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import messages from "@/messages/ru.json";
import { ENTRY_FIELDS, type EntryField } from "@/modules/knowledge/entry-form-schema";
import {
  ENTRY_BODY_MAX_LENGTH,
  ENTRY_TITLE_MAX_LENGTH,
  KNOWLEDGE_ENTRY_TYPES,
} from "@/modules/knowledge/types";

const t = messages.Knowledge.form;

const fieldId = (name: EntryField) => `knowledge-entry-${name}`;

export type EntryFormProps = {
  /** Server action: создание или редактирование. */
  action: (state: EntryFormState, formData: FormData) => Promise<EntryFormState>;
  initialState: EntryFormState;
  submitLabel: string;
  /** Вызывается, когда сервер ответил «сохранено». */
  onSaved: (id: string) => void;
};

/**
 * Форма записи — одна для создания и редактирования. Проверяет ввод сервер (noValidate).
 * Отправляем через startTransition, а не <form action>: иначе React после ответа очистил бы
 * форму, и из-за одной ошибки пропал бы весь текст.
 */
export function EntryForm({ action, initialState, submitLabel, onSaved }: EntryFormProps) {
  const [state, dispatch, pending] = useActionState(action, initialState);
  const { values, fieldErrors: errors } = state;

  // После ответа с ошибками — фокус на первое неверное поле: скринридер сразу прочитает ошибку.
  useEffect(() => {
    const first = ENTRY_FIELDS.find((field) => errors[field] !== undefined);
    if (first) document.getElementById(fieldId(first))?.focus();
  }, [errors]);

  useEffect(() => {
    if (state.savedId !== null) onSaved(state.savedId);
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
              maxLength={ENTRY_TITLE_MAX_LENGTH}
              placeholder={t.placeholders.title}
              defaultValue={values.title ?? ""}
            />
          )}
        </FormField>

        <FormField
          id={fieldId("type")}
          name="type"
          label={t.fields.type}
          error={errors.type}
          required
        >
          {(control) => (
            <NativeSelect
              {...control}
              className="w-full"
              defaultValue={values.type ?? KNOWLEDGE_ENTRY_TYPES[0]}
            >
              {KNOWLEDGE_ENTRY_TYPES.map((type) => (
                <NativeSelectOption key={type} value={type}>
                  {messages.Knowledge.types[type]}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </FormField>

        <FormField
          id={fieldId("body")}
          name="body"
          label={t.fields.body}
          error={errors.body}
          required
        >
          {(control) => (
            <Textarea
              {...control}
              rows={12}
              maxLength={ENTRY_BODY_MAX_LENGTH}
              defaultValue={values.body ?? ""}
            />
          )}
        </FormField>

        {state.formError && (
          <p role="alert" className="text-sm text-destructive">
            {state.formError}
          </p>
        )}
      </div>

      <div className="flex justify-end gap-2 border-t border-border p-4">
        <SheetClose render={<Button type="button" variant="outline" />}>{t.cancel}</SheetClose>
        <Button type="submit" disabled={pending}>
          {pending ? t.submitting : submitLabel}
        </Button>
      </div>
    </form>
  );
}
