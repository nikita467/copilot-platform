"use client";

import { PlusIcon } from "lucide-react";
import { startTransition, useActionState } from "react";

import { initialRetroCardFormState } from "@/app/(app)/rooms/[id]/room-action-state";
import { addRetroCardAction } from "@/app/(app)/rooms/[id]/retro-actions";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";
import { RETRO_CARD_MAX_LENGTH, type RetroColumn } from "@/modules/rooms/types";

const t = messages.Rooms.room.retro;

type AddRetroCardFormProps = { roomId: string; column: RetroColumn };

/**
 * Новая карточка внизу колонки. После добавления поле очищается, фокус остаётся в нём:
 * можно сразу писать следующую. Проверяет сервер (noValidate).
 * Отправляем через startTransition, а не <form action>: иначе после ошибки текст пропал бы.
 */
export function AddRetroCardForm({ roomId, column }: AddRetroCardFormProps) {
  const [state, dispatch, pending] = useActionState(
    addRetroCardAction.bind(null, roomId),
    initialRetroCardFormState(),
  );
  const fieldId = `retro-new-${column}`;
  const statusId = `${fieldId}-status`;
  const columnName = t.columns[column];

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const formData = new FormData(event.currentTarget);
    startTransition(() => dispatch(formData));
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-2">
      <input type="hidden" name="column" value={column} />
      <Label htmlFor={fieldId}>
        {t.add.label}
        <span className="sr-only">: {columnName}</span>
      </Label>
      <Textarea
        // Новый version — успешное добавление: поле пересоздаётся пустым.
        key={state.version}
        id={fieldId}
        name="text"
        rows={2}
        maxLength={RETRO_CARD_MAX_LENGTH}
        placeholder={t.add.placeholder}
        defaultValue={state.text}
        aria-invalid={state.isError || undefined}
        aria-describedby={statusId}
        autoFocus={state.version > 0}
      />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button
          type="submit"
          size="sm"
          variant="outline"
          aria-disabled={pending}
          className={cn(pending && "cursor-wait")}
        >
          <PlusIcon aria-hidden data-icon="inline-start" />
          {pending ? t.add.submitting : t.add.submit}
          <span className="sr-only">: {columnName}</span>
        </Button>
        {/* Всегда в разметке, чтобы скринридер заметил появление текста. */}
        <p
          id={statusId}
          role="status"
          className={cn("min-h-5 text-sm", state.isError ? "text-destructive" : "text-foreground")}
        >
          {state.message}
        </p>
      </div>
    </form>
  );
}
