"use client";

import { startTransition, useActionState, useEffect } from "react";

import { recordDecisionAction } from "@/app/(app)/rooms/[id]/actions";
import {
  initialDecisionFormState,
  type DecisionFormState,
} from "@/app/(app)/rooms/[id]/room-action-state";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { fillTemplate } from "@/lib/fill-template";
import { formatHours } from "@/lib/format";
import messages from "@/messages/ru.json";
import { DECISION_HOURS_STEP, type DecisionFormValues } from "@/modules/rooms/room-input-schema";
import { DECISION_HOURS_MAX, DECISION_MAX_LENGTH } from "@/modules/rooms/types";

const t = messages.Rooms.room.decision;

type DecisionFormProps = {
  id: string;
  roomId: string;
  itemId: string;
  initial: DecisionFormValues;
  /** Среднее по голосам — подсказка для итоговой оценки. null — итог скрыт или голосов нет. */
  averageHours: number | null;
  onDone: (result: NonNullable<DecisionFormState["result"]>) => void;
  onCancel: () => void;
};

/**
 * Форма решения ведущего: текст и необязательная итоговая оценка. Проверяет сервер (noValidate).
 * Отправляем через startTransition, а не <form action>: иначе после ошибки форма очистилась бы.
 */
export function DecisionForm({
  id,
  roomId,
  itemId,
  initial,
  averageHours,
  onDone,
  onCancel,
}: DecisionFormProps) {
  const [state, dispatch, pending] = useActionState(
    recordDecisionAction.bind(null, roomId, itemId),
    initialDecisionFormState(initial),
  );
  const { values, fieldErrors: errors } = state;
  const textId = `${id}-text`;
  const hoursId = `${id}-hours`;

  // После ответа с ошибками — фокус на первое неверное поле: скринридер сразу прочитает ошибку.
  useEffect(() => {
    if (errors.text) document.getElementById(textId)?.focus();
    else if (errors.hours) document.getElementById(hoursId)?.focus();
  }, [errors, textId, hoursId]);

  useEffect(() => {
    if (state.result) onDone(state.result);
  }, [state, onDone]);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => dispatch(formData));
  }

  const hoursHint =
    averageHours === null
      ? t.hoursHint
      : `${t.hoursHint} ${fillTemplate(t.averageHint, { hours: formatHours(averageHours) })}`;

  return (
    <form id={id} noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
      <FormField id={textId} name="text" label={t.fields.text} error={errors.text} required>
        {(control) => (
          <Textarea
            {...control}
            autoFocus
            rows={3}
            maxLength={DECISION_MAX_LENGTH}
            defaultValue={values.text ?? ""}
          />
        )}
      </FormField>
      <FormField
        id={hoursId}
        name="hours"
        label={t.fields.hours}
        error={errors.hours}
        hint={hoursHint}
      >
        {(control) => (
          <Input
            {...control}
            type="number"
            inputMode="decimal"
            min={DECISION_HOURS_STEP}
            max={DECISION_HOURS_MAX}
            step={DECISION_HOURS_STEP}
            defaultValue={values.hours ?? ""}
            className="w-32"
          />
        )}
      </FormField>
      {state.formError && (
        <p role="alert" className="text-sm text-destructive">
          {state.formError}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? t.submitting : t.submit}
        </Button>
        <Button type="button" variant="outline" onClick={onCancel}>
          {t.cancel}
        </Button>
      </div>
    </form>
  );
}
