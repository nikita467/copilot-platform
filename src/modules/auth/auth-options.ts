import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";

import { readAuthSecret } from "@/modules/auth/auth-env";
import { readClientIp } from "@/modules/auth/client-ip";
import { credentialsSchema } from "@/modules/auth/credentials-schema";
import { LOGIN_BLOCKED, LOGIN_UNAVAILABLE } from "@/modules/auth/login-errors";
import { LOGIN_PATH } from "@/modules/auth/login-path";
import { logIn } from "@/modules/auth/login-service";

/** Через сколько после входа попросим войти снова. */
const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

/** Часть запроса, которую Auth.js передаёт вместе с формой. */
type LoginRequest = { headers?: Record<string, unknown> };

/**
 * Проверяет форму входа. null — неверная почта или пароль, без уточнения, что именно.
 * Через эту функцию идёт любой вход, в том числе запрос в обход формы.
 */
export async function authorizeLogin(
  credentials: unknown,
  request: LoginRequest,
): Promise<{ id: string } | null> {
  const parsed = credentialsSchema.safeParse(credentials);
  if (!parsed.success) return null;
  const ip = readClientIp(request.headers?.["x-forwarded-for"]);
  let result: Awaited<ReturnType<typeof logIn>>;
  try {
    result = await logIn(parsed.data, ip, new Date());
  } catch (error) {
    // Auth.js отдаёт текст ошибки в браузер, поэтому подробности — только в лог сервера.
    console.error(error);
    throw new Error(LOGIN_UNAVAILABLE);
  }
  if (result === "blocked") throw new Error(LOGIN_BLOCKED);
  return result && { id: result.userId };
}

/**
 * Настройки Auth.js. Функция, а не константа: ключ читается при запросе,
 * поэтому сборка работает без .env.local.
 */
export function getAuthOptions(): NextAuthOptions {
  return {
    secret: readAuthSecret(),
    session: { strategy: "jwt", maxAge: SESSION_MAX_AGE_SECONDS },
    pages: { signIn: LOGIN_PATH, error: LOGIN_PATH },
    providers: [
      CredentialsProvider({
        credentials: { email: { type: "email" }, password: { type: "password" } },
        authorize: authorizeLogin,
      }),
    ],
    callbacks: {
      // В cookie лежит только id. Имя, роль и участника читаем из базы при каждом запросе:
      // смена роли или удаление человека действуют сразу, а не после нового входа.
      jwt: ({ token }) => ({ sub: token.sub }),
      session: ({ session, token }) => ({ ...session, user: { id: token.sub } }),
    },
  };
}
