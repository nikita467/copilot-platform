"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";

import { renameSelfAction } from "@/app/(app)/settings/actions";
import { INITIAL_NAME_FORM_STATE } from "@/app/(app)/settings/name-form-state";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fillTemplate } from "@/lib/fill-template";
import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";
import { NAME_MAX_LENGTH } from "@/modules/users/profile-schema";

const t = messages.Settings.profile;

/**
 * Своё имя. Проверяет сервер (noValidate). Отправляем через startTransition, а не <form action>:
 * иначе React после ответа с ошибкой вернул бы в поле прежнее имя.
 */
export function NameForm({ name }: { name: string }) {
  const [state, dispatch, pending] = useActionState(renameSelfAction, INITIAL_NAME_FORM_STATE);
  const input = useRef<HTMLInputElement>(null);

  // Ошибка в имени — фокус в поле: скринридер сразу её прочитает.
  useEffect(() => {
    if (state.error !== null) input.current?.focus();
  }, [state]);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const formData = new FormData(event.currentTarget);
    startTransition(() => dispatch(formData));
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex max-w-md flex-col gap-4">
      <FormField
        id="settings-name"
        name="name"
        label={t.name}
        hint={fillTemplate(t.nameHint, { max: NAME_MAX_LENGTH })}
        error={state.error ?? undefined}
        required
      >
        {(control) => <Input {...control} ref={input} autoComplete="name" defaultValue={name} />}
      </FormField>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button type="submit" aria-disabled={pending} className={cn(pending && "cursor-wait")}>
          {t.submit}
        </Button>
        {/* Всегда в разметке, чтобы скринридер заметил появление текста. */}
        <p role="status" className={cn("min-h-5 text-sm", state.isError && "text-destructive")}>
          {pending ? t.saving : state.message}
        </p>
      </div>
    </form>
  );
}
