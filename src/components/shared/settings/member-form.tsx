"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";

import { updateMemberAction } from "@/app/(app)/settings/team/actions";
import { INITIAL_MEMBER_FORM_STATE } from "@/app/(app)/settings/team/member-form-state";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { fillTemplate } from "@/lib/fill-template";
import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";
import type { MemberSettings } from "@/modules/team/members-service";
import { APP_ROLES } from "@/modules/users/types";

const t = messages.Settings.team;
const roleNames = messages.Auth.roles;

type MemberFormProps = { member: MemberSettings; maxHours: number };

/** Роль и часы одного участника. Свою роль человек только видит. Проверяет ввод сервер. */
export function MemberForm({ member, maxHours }: MemberFormProps) {
  const { id, fullName, appRole, weeklyCapacityHours, isSelf } = member;
  const [state, dispatch, pending] = useActionState(
    updateMemberAction.bind(null, id),
    INITIAL_MEMBER_FORM_STATE,
  );
  const hoursInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (state.hoursError !== null) hoursInput.current?.focus();
  }, [state]);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const formData = new FormData(event.currentTarget);
    // Отправляем только изменённое: иначе вернули бы старую роль, которую уже сменил другой владелец.
    if (formData.get("appRole") === appRole) formData.delete("appRole");
    if (formData.get("weeklyCapacityHours") === String(weeklyCapacityHours)) {
      formData.delete("weeklyCapacityHours");
    }
    startTransition(() => dispatch(formData));
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-start gap-4">
        {appRole === null || isSelf ? (
          <div className="flex w-48 flex-col gap-2 text-sm">
            <span className="font-medium">{t.appRole}</span>
            <span>{appRole === null ? t.noLogin : roleNames[appRole]}</span>
            {isSelf && <span className="text-xs text-muted-foreground">{t.ownRoleHint}</span>}
          </div>
        ) : (
          <div className="w-48">
            <FormField id={`role-${id}`} name="appRole" label={t.appRole}>
              {(control) => (
                <NativeSelect {...control} className="w-full" defaultValue={appRole}>
                  {APP_ROLES.map((role) => (
                    <NativeSelectOption key={role} value={role}>
                      {roleNames[role]}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              )}
            </FormField>
          </div>
        )}
        <div className="w-48">
          <FormField
            id={`hours-${id}`}
            name="weeklyCapacityHours"
            label={t.hours}
            hint={fillTemplate(t.hoursHint, { max: maxHours })}
            error={state.hoursError ?? undefined}
            required
          >
            {(control) => (
              <Input
                {...control}
                ref={hoursInput}
                inputMode="numeric"
                autoComplete="off"
                defaultValue={weeklyCapacityHours}
              />
            )}
          </FormField>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button
          type="submit"
          variant="outline"
          aria-label={`${t.submit}: ${fullName}`}
          aria-disabled={pending}
          className={cn(pending && "cursor-wait")}
        >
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
