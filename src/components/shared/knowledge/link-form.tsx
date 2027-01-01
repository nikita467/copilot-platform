"use client";

import { startTransition, useActionState, useEffect, useId, useRef } from "react";

import { addLinkAction } from "@/app/(app)/knowledge/actions";
import { INITIAL_LINK_FORM_STATE } from "@/app/(app)/knowledge/form-state";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import {
  NativeSelect,
  NativeSelectOptGroup,
  NativeSelectOption,
} from "@/components/ui/native-select";
import messages from "@/messages/ru.json";
import { toTargetValue } from "@/modules/knowledge/link-form-schema";
import {
  KNOWLEDGE_LINK_TYPES,
  LINK_TARGET_KINDS,
  type LinkTargets,
} from "@/modules/knowledge/types";

const t = messages.Knowledge.links;

type LinkFormProps = {
  entryId: string;
  targets: LinkTargets;
  /** Начали новую попытку: прежнее сообщение над формой больше не относится к делу. */
  onSubmit: () => void;
  onAdded: () => void;
};

/** «Добавить связь»: тип и объект. После успеха выбор очищается, после ошибки — остаётся. */
export function LinkForm({ entryId, targets, onSubmit, onAdded }: LinkFormProps) {
  const [state, dispatch, pending] = useActionState(
    addLinkAction.bind(null, entryId),
    INITIAL_LINK_FORM_STATE,
  );
  // Next.js держит прошлые страницы скрытыми в разметке: с постоянными id поля собирали бы и их подписи.
  const formId = useId();
  const headingId = `${formId}-heading`;
  const typeId = `${formId}-type`;
  const targetId = `${formId}-target`;
  const formRef = useRef<HTMLFormElement>(null);
  const { fieldErrors: errors } = state;

  useEffect(() => {
    if (errors.type) document.getElementById(typeId)?.focus();
    else if (errors.target) document.getElementById(targetId)?.focus();
  }, [errors, typeId, targetId]);

  useEffect(() => {
    if (!state.added) return;
    formRef.current?.reset();
    onAdded();
  }, [state, onAdded]);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const formData = new FormData(event.currentTarget);
    onSubmit();
    startTransition(() => dispatch(formData));
  }

  return (
    <form
      ref={formRef}
      noValidate
      aria-labelledby={headingId}
      onSubmit={handleSubmit}
      className="flex flex-col gap-4 border-t pt-4"
    >
      <h3 id={headingId} className="font-semibold">
        {t.addTitle}
      </h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id={typeId} name="type" label={t.fields.type} error={errors.type} required>
          {(control) => (
            <NativeSelect {...control} className="w-full">
              {KNOWLEDGE_LINK_TYPES.map((type) => (
                <NativeSelectOption key={type} value={type}>
                  {t.types[type].out}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </FormField>
        <FormField
          id={targetId}
          name="target"
          label={t.fields.target}
          error={errors.target}
          required
        >
          {(control) => (
            <NativeSelect {...control} className="w-full">
              <NativeSelectOption value="">{t.choose}</NativeSelectOption>
              {LINK_TARGET_KINDS.filter((kind) => targets[kind].length > 0).map((kind) => (
                <NativeSelectOptGroup key={kind} label={t.kindGroups[kind]}>
                  {targets[kind].map(({ id, title }) => (
                    <NativeSelectOption key={id} value={toTargetValue({ kind, id })}>
                      {title}
                    </NativeSelectOption>
                  ))}
                </NativeSelectOptGroup>
              ))}
            </NativeSelect>
          )}
        </FormField>
      </div>
      {state.formError && (
        <p role="alert" className="text-destructive">
          {state.formError}
        </p>
      )}
      <Button type="submit" variant="outline" aria-disabled={pending} className="self-start">
        {pending ? t.submitting : t.submit}
      </Button>
    </form>
  );
}
