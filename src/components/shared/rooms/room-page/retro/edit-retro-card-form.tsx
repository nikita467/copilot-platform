"use client";

import { startTransition, useActionState, useEffect } from "react";

import { initialRetroCardFormState } from "@/app/(app)/rooms/[id]/room-action-state";
import { updateRetroCardAction } from "@/app/(app)/rooms/[id]/retro-actions";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";
import { RETRO_CARD_MAX_LENGTH } from "@/modules/rooms/types";

const t = messages.Rooms.room.retro.edit;

type EditRetroCardFormProps = {
  id: string;
  roomId: string;
  cardId: string;
  text: string;
  /** Сервер ответил без ошибки: правку закрываем и показываем этот текст. */
  onDone: (message: string) => void;
  onCancel: () => void;
};

/** Правка текста своей карточки. Escape или «Отмена» закрывают форму без сохранения. */
export function EditRetroCardForm({
  id,
  roomId,
  cardId,
  text,
  onDone,
  onCancel,
}: EditRetroCardFormProps) {
  const [state, dispatch, pending] = useActionState(
    updateRetroCardAction.bind(null, roomId, cardId),
    initialRetroCardFormState(text),
  );
  const fieldId = `${id}-text`;
  const errorId = `${id}-error`;

  useEffect(() => {
    if (state.version > 0 && state.message) onDone(state.message);
  }, [state, onDone]);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const formData = new FormData(event.currentTarget);
    startTransition(() => dispatch(formData));
  }

  return (
    <form
      id={id}
      noValidate
      onSubmit={handleSubmit}
      onKeyDown={(event) => {
        if (event.key === "Escape") onCancel();
      }}
      className="flex flex-col gap-2"
    >
      <Label htmlFor={fieldId} className="sr-only">
        {t.label}
      </Label>
      <Textarea
        id={fieldId}
        name="text"
        rows={3}
        autoFocus
        maxLength={RETRO_CARD_MAX_LENGTH}
        defaultValue={state.text}
        aria-invalid={state.isError || undefined}
        aria-describedby={state.isError ? errorId : undefined}
      />
      {state.isError && (
        <p id={errorId} role="alert" className="text-sm text-destructive">
          {state.message}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          type="submit"
          size="sm"
          aria-disabled={pending}
          className={cn(pending && "cursor-wait")}
        >
          {pending ? t.submitting : t.submit}
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={onCancel}>
          {t.cancel}
        </Button>
      </div>
    </form>
  );
}
