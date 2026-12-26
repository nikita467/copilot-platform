import type { Credentials } from "@/modules/auth/credentials-schema";
import { verifyCredentials } from "@/modules/auth/service";
import type { AuthenticatedUser } from "@/modules/auth/types";
import { registerLoginAttempt, registerLoginSuccess } from "@/modules/login-throttle/service";

/**
 * Вход с защитой от подбора (ADR 0013). "blocked" — слишком много попыток: пароль даже не
 * сверяем, поэтому верный во время паузы тоже не подойдёт. null — неверная почта или пароль.
 */
export async function logIn(
  credentials: Credentials,
  ip: string,
  now: Date,
): Promise<AuthenticatedUser | "blocked" | null> {
  const source = { email: credentials.email, ip };
  if ((await registerLoginAttempt(source, now)) === "blocked") return "blocked";

  const user = await verifyCredentials(credentials);
  if (user) await registerLoginSuccess(source);
  return user;
}
