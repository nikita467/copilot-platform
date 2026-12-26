import { randomBytes } from "node:crypto";

import { hashPassword, verifyPassword } from "@/modules/auth/password";
import type { AuthenticatedUser, CurrentUser } from "@/modules/auth/types";
import { findActiveUserById, findLoginByEmail } from "@/modules/users/repository";

import type { Credentials } from "./credentials-schema";

let dummyHash: Promise<string> | undefined;

/**
 * Хеш случайного пароля. Когда почты нет, сверяем пароль с ним: тогда ответ занимает столько же
 * времени, сколько при неверном пароле, и по скорости нельзя узнать, есть ли такая почта.
 */
function getDummyHash(): Promise<string> {
  dummyHash ??= hashPassword(randomBytes(32).toString("base64"));
  return dummyHash;
}

/**
 * Проверяет почту и пароль (вход уже проверен схемой Zod в контроллере).
 * На любую ошибку — неизвестная почта, нет пароля, неверный пароль — один ответ `null`,
 * чтобы форма входа не подсказывала, какие почты есть в системе.
 */
export async function verifyCredentials({
  email,
  password,
}: Credentials): Promise<AuthenticatedUser | null> {
  const record = await findLoginByEmail(email);
  const matches = await verifyPassword(password, record?.passwordHash ?? (await getDummyHash()));
  if (!record?.passwordHash || !matches) return null;

  // Хеш пароля дальше сервиса не уходит.
  const { userId, memberId, name, role } = record;
  return { userId, memberId, name, email: record.email, role };
}

/** Человек из сессии. null — его удалили или убрали из команды: войти заново он не сможет. */
export async function getActiveUser(userId: string): Promise<CurrentUser | null> {
  return (await findActiveUserById(userId)) ?? null;
}
