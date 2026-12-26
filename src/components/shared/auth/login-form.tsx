"use client";

import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fillTemplate } from "@/lib/fill-template";
import messages from "@/messages/ru.json";
import { credentialsSchema, MAX_PASSWORD_LENGTH } from "@/modules/auth/credentials-schema";
import { LOGIN_BLOCKED } from "@/modules/auth/login-errors";
import { LOGIN_WINDOW_MINUTES } from "@/modules/login-throttle/types";

const t = messages.Auth;

type FieldName = "email" | "password";
type FormErrors = Partial<Record<FieldName | "form", string>>;

function findFieldErrors(values: Record<FieldName, unknown>): FormErrors {
  const parsed = credentialsSchema.safeParse(values);
  if (parsed.success) return {};
  const wrong = new Set(parsed.error.issues.map((issue) => issue.path[0]));
  return {
    email: wrong.has("email") ? t.errors.email : undefined,
    password: wrong.has("password") ? t.errors.password : undefined,
  };
}

/** Код отказа → текст. Незнакомый код — это сбой у нас. */
function describeError(code: string | null | undefined): string {
  if (code === "CredentialsSignin") return t.errors.invalid;
  if (code === LOGIN_BLOCKED) {
    return fillTemplate(t.errors.blocked, { minutes: LOGIN_WINDOW_MINUTES });
  }
  return t.errors.unavailable;
}

/** Ответ Auth.js → текст ошибки. null — вошли. */
async function requestLogin(email: string, password: string): Promise<string | null> {
  try {
    const result = await signIn("credentials", { email, password, redirect: false });
    if (result?.ok && !result.error) return null;
    return describeError(result?.error);
  } catch (error) {
    console.error(error);
    return t.errors.unavailable;
  }
}

/** Форма входа. redirectTo уже проверен на сервере (safeCallbackPath). */
export function LoginForm({ redirectTo }: { redirectTo: string }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<FormErrors>({});
  const [pending, setPending] = useState(false);

  // После ошибки — фокус на поле, которое нужно исправить: скринридер сразу его прочитает.
  useEffect(() => {
    const field = errors.email ? "email" : errors.password || errors.form ? "password" : null;
    if (field) formRef.current?.querySelector<HTMLInputElement>(`[name="${field}"]`)?.focus();
  }, [errors]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "");
    const password = String(data.get("password") ?? "");

    const fieldErrors = findFieldErrors({ email, password });
    if (fieldErrors.email || fieldErrors.password) return setErrors(fieldErrors);

    setErrors({});
    setPending(true);
    const error = await requestLogin(email, password);
    if (error === null) {
      // Кнопка остаётся «Входим…», пока открывается страница.
      router.replace(redirectTo);
      return;
    }
    setPending(false);
    setErrors({ form: error });
  }

  return (
    // method="post": если скрипты ещё не загрузились, пароль не попадёт в адрес страницы.
    <form
      ref={formRef}
      method="post"
      noValidate
      onSubmit={handleSubmit}
      className="flex flex-col gap-4"
    >
      <FormField id="login-email" name="email" label={t.email} error={errors.email} required>
        {(control) => <Input {...control} type="email" autoComplete="username" />}
      </FormField>
      <FormField
        id="login-password"
        name="password"
        label={t.password}
        error={errors.password}
        required
      >
        {(control) => (
          <Input
            {...control}
            type="password"
            autoComplete="current-password"
            maxLength={MAX_PASSWORD_LENGTH}
          />
        )}
      </FormField>
      {errors.form && (
        <p role="alert" className="text-sm text-destructive">
          {errors.form}
        </p>
      )}
      <Button type="submit" disabled={pending}>
        {pending ? t.submitting : t.submit}
      </Button>
    </form>
  );
}
