"use server";

import { revalidatePath } from "next/cache";

import { getCurrentActor } from "@/lib/current-member";
import { fillTemplate } from "@/lib/fill-template";
import { logActionError } from "@/lib/log-action-error";
import messages from "@/messages/ru.json";
import {
  NAME_MAX_LENGTH,
  type NameError,
  nameSchema,
  themeSchema,
} from "@/modules/users/profile-schema";
import { renameSelf, setOwnTheme } from "@/modules/users/service";

import type { NameFormState } from "./name-form-state";

// Контроллер настроек профиля: проверяет вход и зовёт сервис. Чей это профиль, берёт из сессии.

const t = messages.Settings.profile;

const fieldError = (code: NameError): NameFormState => ({
  error: fillTemplate(t.errors[code], { max: NAME_MAX_LENGTH }),
  message: null,
  isError: true,
});

const answer = (message: string, isError = false): NameFormState => ({
  error: null,
  message,
  isError,
});

export async function renameSelfAction(
  _previous: NameFormState,
  formData: FormData,
): Promise<NameFormState> {
  const parsed = nameSchema.safeParse(formData.get("name"));
  if (!parsed.success) {
    const code = parsed.error.issues[0].message;
    return fieldError(code in t.errors ? (code as NameError) : "required");
  }

  try {
    const result = await renameSelf(parsed.data, await getCurrentActor());
    if (!result.success) {
      if (result.reason === "taken") return fieldError("taken");
      return answer(result.reason === "forbidden" ? messages.Auth.forbidden : t.saveError, true);
    }
    if (!result.changed) return answer(t.unchanged);
  } catch (error) {
    logActionError(error);
    return answer(t.saveError, true);
  }

  // Имя видно почти на каждой странице и в шапке.
  revalidatePath("/", "layout");
  return answer(t.saved);
}

/**
 * Сохраняет тему, отвечает, удалось ли. Страницы не обновляем: браузер уже показал новую тему,
 * а запоздавший ответ на прошлое нажатие вернул бы старую.
 */
export async function saveThemeAction(rawTheme: unknown): Promise<boolean> {
  const parsed = themeSchema.safeParse(rawTheme);
  if (!parsed.success) return false;
  try {
    return (await setOwnTheme(parsed.data, await getCurrentActor())).success;
  } catch (error) {
    logActionError(error);
    return false;
  }
}
