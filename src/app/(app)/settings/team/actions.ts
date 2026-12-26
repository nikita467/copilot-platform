"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getCurrentActor } from "@/lib/current-member";
import { fillTemplate } from "@/lib/fill-template";
import { logActionError } from "@/lib/log-action-error";
import messages from "@/messages/ru.json";
import { memberUpdateSchema } from "@/modules/team/member-form-schema";
import { updateMember } from "@/modules/team/members-service";
import { MAX_WEEKLY_CAPACITY_HOURS } from "@/modules/team/schema";

import type { MemberFormState } from "./member-form-state";

// Контроллер вкладки «Команда»: проверяет вход и зовёт сервис.

const t = messages.Settings.team;

const answer = (message: string, isError = false): MemberFormState => ({
  hoursError: null,
  message,
  isError,
});

export async function updateMemberAction(
  rawId: string,
  _previous: MemberFormState,
  formData: FormData,
): Promise<MemberFormState> {
  const id = z.uuid().safeParse(rawId);
  if (!id.success) return answer(t.errors.notFound, true);

  const parsed = memberUpdateSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const badHours = parsed.error.issues.some(({ path }) => path[0] === "weeklyCapacityHours");
    if (!badHours) return answer(t.saveError, true);
    const hoursError = fillTemplate(t.errors.hours, { max: MAX_WEEKLY_CAPACITY_HOURS });
    return { hoursError, message: null, isError: true };
  }

  try {
    const result = await updateMember(id.data, parsed.data, await getCurrentActor());
    if (!result.success) {
      const { reason } = result;
      return answer(reason === "forbidden" ? messages.Auth.forbidden : t.errors[reason], true);
    }
    if (!result.changed) return answer(t.unchanged);
  } catch (error) {
    logActionError(error);
    return answer(t.saveError, true);
  }

  // Часы меняют загрузку на «Команде» и дашборде, роль — кнопки на всех страницах.
  revalidatePath("/", "layout");
  return answer(t.saved);
}
