import { DEMO_USERS, USER_IDS } from "@/seed/demo-users";

export type DemoName = keyof typeof USER_IDS;

/** Общий пароль демо-людей на этот запуск: его придумывает playwright.config.ts. */
export function demoPassword(): string {
  const password = process.env.E2E_PASSWORD;
  if (!password) throw new Error("Нет E2E_PASSWORD: запускай через pnpm test:e2e");
  return password;
}

export function demoUser(name: DemoName) {
  const user = DEMO_USERS.find(({ id }) => id === USER_IDS[name]);
  if (!user) throw new Error(`Нет демо-пользователя ${name}`);
  return user;
}
