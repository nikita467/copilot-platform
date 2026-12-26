"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";

import type { RoomFormOptions } from "@/app/(app)/rooms/actions";
import type { RoomFormState } from "@/app/(app)/rooms/form-state";
import { FormField } from "@/components/shared/form-field";
import { ParticipantFieldset } from "@/components/shared/rooms/participant-fieldset";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { SheetClose } from "@/components/ui/sheet";
import messages from "@/messages/ru.json";
import { ROOM_TITLE_MAX_LENGTH, ROOM_TYPES } from "@/modules/rooms/types";

const t = messages.Rooms;

const TITLE_ID = "room-title";
const TYPE_ID = "room-type";

type RoomFormProps = RoomFormOptions & {
  action: (state: RoomFormState, formData: FormData) => Promise<RoomFormState>;
  initialState: RoomFormState;
  /** Вызывается, когда сервер ответил «создано». */
  onSaved: (saved: NonNullable<RoomFormState["saved"]>) => void;
};

/**
 * Форма «Новая комната». Проверяет ввод сервер (noValidate).
 * Отправляем через startTransition, а не <form action>: иначе после ошибки форма очистилась бы.
 */
export function RoomForm({
  action,
  initialState,
  onSaved,
  members,
  currentMemberId,
}: RoomFormProps) {
  const [state, dispatch, pending] = useActionState(action, initialState);
  const { values, fieldErrors: errors } = state;
  const formRef = useRef<HTMLFormElement>(null);

  // После ответа с ошибками — фокус на первое неверное поле: скринридер сразу прочитает ошибку.
  useEffect(() => {
    const form = formRef.current;
    if (!form) return;
    if (errors.title) document.getElementById(TITLE_ID)?.focus();
    else if (errors.type) document.getElementById(TYPE_ID)?.focus();
    else if (errors.participantIds) {
      form.querySelector<HTMLInputElement>('input[name="participantIds"]')?.focus();
    }
  }, [errors]);

  useEffect(() => {
    if (state.saved) onSaved(state.saved);
  }, [state, onSaved]);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => dispatch(formData));
  }

  return (
    <form ref={formRef} noValidate onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-4 pt-1 pb-4">
        <FormField
          id={TITLE_ID}
          name="title"
          label={t.form.fields.title}
          error={errors.title}
          required
        >
          {(control) => (
            <Input
              {...control}
              autoFocus
              maxLength={ROOM_TITLE_MAX_LENGTH}
              placeholder={t.form.placeholders.title}
              defaultValue={values.title ?? ""}
            />
          )}
        </FormField>

        <FormField id={TYPE_ID} name="type" label={t.form.fields.type} error={errors.type} required>
          {(control) => (
            <NativeSelect
              {...control}
              className="w-full"
              defaultValue={values.type ?? ROOM_TYPES[0]}
            >
              {ROOM_TYPES.map((type) => (
                <NativeSelectOption key={type} value={type}>
                  {t.types[type]}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </FormField>

        <ParticipantFieldset
          members={members}
          currentMemberId={currentMemberId}
          selected={values.participantIds ?? []}
          error={errors.participantIds}
        />

        {state.formError && (
          <p role="alert" className="text-sm text-destructive">
            {state.formError}
          </p>
        )}
      </div>

      <div className="flex justify-end gap-2 border-t border-border p-4">
        <SheetClose render={<Button type="button" variant="outline" />}>{t.form.cancel}</SheetClose>
        <Button type="submit" disabled={pending}>
          {pending ? t.form.submitting : t.form.submit}
        </Button>
      </div>
    </form>
  );
}
