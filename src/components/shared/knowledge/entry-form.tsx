"use client";

import { startTransition, useActionState, useEffect, useId, useState } from "react";

import type { EntryFormState } from "@/app/(app)/knowledge/form-state";
import { EntryContentFields } from "@/components/shared/knowledge/entry-content-fields";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { SheetClose } from "@/components/ui/sheet";
import messages from "@/messages/ru.json";
import { ENTRY_FIELDS, type EntryField } from "@/modules/knowledge/entry-form-schema";
import {
  ENTRY_TITLE_MAX_LENGTH,
  KNOWLEDGE_ENTRY_TYPES,
  type KnowledgeEntryType,
} from "@/modules/knowledge/types";

const t = messages.Knowledge.form;

export type EntryFormProps = {
  /** Server action: создание или редактирование. */
  action: (state: EntryFormState, formData: FormData) => Promise<EntryFormState>;
  initialState: EntryFormState;
  submitLabel: string;
  /** Из каких типов можно выбрать. При правке разбор и обычная запись не превращаются друг в друга. */
  types?: readonly KnowledgeEntryType[];
  typeHint?: string;
  /** Вызывается, когда сервер ответил «сохранено». */
  onSaved: (id: string) => void;
};

/**
 * Форма записи — одна для создания и редактирования. Проверяет ввод сервер (noValidate).
 * Отправляем через startTransition, а не <form action>: иначе React после ответа очистил бы
 * форму, и из-за одной ошибки пропал бы весь текст.
 */
export function EntryForm({
  action,
  initialState,
  submitLabel,
  types = KNOWLEDGE_ENTRY_TYPES,
  typeHint,
  onSaved,
}: EntryFormProps) {
  const [state, dispatch, pending] = useActionState(action, initialState);
  const { values, fieldErrors: errors } = state;
  // Next.js держит прошлую страницу скрытой в разметке: с постоянным id подписи достались бы её форме.
  const formId = useId();
  const fieldId = (name: EntryField) => `${formId}-${name}`;
  const [type, setType] = useState(
    () => types.find((option) => option === initialState.values.type) ?? types[0],
  );

  // После ответа с ошибками — фокус на первое неверное поле: скринридер сразу прочитает ошибку.
  useEffect(() => {
    const first = ENTRY_FIELDS.find((field) => errors[field] !== undefined);
    if (first) document.getElementById(`${formId}-${first}`)?.focus();
  }, [errors, formId]);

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
          hint={typeHint}
          required
        >
          {(control) => (
            <NativeSelect
              {...control}
              className="w-full"
              value={type}
              onChange={({ target }) =>
                setType(types.find((option) => option === target.value) ?? types[0])
              }
            >
              {types.map((option) => (
                <NativeSelectOption key={option} value={option}>
                  {messages.Knowledge.types[option]}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </FormField>

        <EntryContentFields type={type} values={values} errors={errors} fieldId={fieldId} />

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
