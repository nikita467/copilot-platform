import { randomBytes } from "node:crypto";

import type { Database } from "@/lib/db/client";
import { hashPassword, type ScryptParams } from "@/modules/auth/password";
import { seedDemoData, type SeedResult } from "@/seed/seed";

/*
 * Seed для тестов с настоящей базой (pnpm test:db). Пароль демо-пользователей придумывается
 * заново при каждом запуске тестов: так в репозитории нет ни одного пароля, даже тестового.
 */

/** Пароль демо-пользователей в тестовой базе на этот запуск тестов. */
export const TEST_DEMO_PASSWORD = randomBytes(18).toString("base64url");

/** Дешёвые параметры scrypt: тестам важна правильность, а не стойкость к подбору. */
export const TEST_SCRYPT_PARAMS: ScryptParams = { N: 2 ** 10, r: 8, p: 1 };

export function hashForTests(password: string): Promise<string> {
  return hashPassword(password, TEST_SCRYPT_PARAMS);
}

export function seedDemoDataForTests(db: Database, now: Date): Promise<SeedResult> {
  return seedDemoData(db, now, { demoPassword: TEST_DEMO_PASSWORD, hash: hashForTests });
}
