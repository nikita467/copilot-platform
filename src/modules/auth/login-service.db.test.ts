import { randomBytes } from "node:crypto";

import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";

import { closeDb, getDb } from "@/lib/db/client";
import { loadLocalEnv } from "@/lib/db/load-env";
import { logIn } from "@/modules/auth/login-service";
import { loginThrottles } from "@/modules/login-throttle/schema";
import { LOGIN_ATTEMPT_LIMITS } from "@/modules/login-throttle/types";
import { seedDemoDataForTests, TEST_DEMO_PASSWORD } from "@/seed/test-seed";

// Работает с настоящей базой: pnpm test:db. Вход целиком: счётчики, пароль, снова счётчики.

loadLocalEnv();
vi.stubEnv("NEXTAUTH_SECRET", randomBytes(32).toString("base64"));

const NOW = new Date("2026-12-22T12:00:00Z");
const LATER = new Date("2026-12-22T12:15:00Z");
const ALINA = "alina@kvarta.example";
const LIMIT = LOGIN_ATTEMPT_LIMITS.email_ip;

/** Пароль нарочно сверяется медленно: на занятом компьютере обычных 5 секунд не хватает. */
const SLOW_TEST_MS = 20_000;

const enter = (password: string, email = ALINA, now = NOW) =>
  logIn({ email, password }, "203.0.113.1", now);

async function failTimes(count: number, email = ALINA) {
  const results = [];
  for (let n = 0; n < count; n++) results.push(await enter("неверный", email));
  return results;
}

beforeAll(async () => {
  await seedDemoDataForTests(getDb(), new Date());
});
beforeEach(async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  await getDb().delete(loginThrottles);
});
afterAll(async () => {
  await getDb().delete(loginThrottles);
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  await closeDb();
});

it("во время паузы не подходит и верный пароль, после неё — подходит", async () => {
  expect(await failTimes(LIMIT)).toEqual(Array(LIMIT).fill(null));
  expect(await enter(TEST_DEMO_PASSWORD)).toBe("blocked");
  expect(await enter(TEST_DEMO_PASSWORD, ALINA, LATER)).toMatchObject({ email: ALINA });
});

it("ошибся четыре раза и вошёл — счёт начинается заново", async () => {
  await failTimes(LIMIT - 1);
  expect(await enter(TEST_DEMO_PASSWORD)).toMatchObject({ email: ALINA });
  expect(await failTimes(LIMIT)).toEqual(Array(LIMIT).fill(null));
});

it(
  "неизвестная почта получает те же ответы, что и настоящая",
  { timeout: SLOW_TEST_MS },
  async () => {
    const unknown = await failTimes(LIMIT + 1, "nobody@kvarta.example");
    expect(unknown).toEqual(await failTimes(LIMIT + 1));
    expect(unknown.at(-1)).toBe("blocked");
  },
);
