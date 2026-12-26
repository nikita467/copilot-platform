import { expect, it } from "vitest";

import { MIN_AUTH_SECRET_LENGTH, readAuthSecret } from "@/modules/auth/auth-env";

it("возвращает ключ достаточной длины", () => {
  const secret = "k".repeat(MIN_AUTH_SECRET_LENGTH);
  expect(readAuthSecret({ NEXTAUTH_SECRET: ` ${secret} ` })).toBe(secret);
});

it("без ключа или с коротким — понятная ошибка", () => {
  expect(() => readAuthSecret({})).toThrow(/\.env\.example/);
  expect(() => readAuthSecret({ NEXTAUTH_SECRET: "  " })).toThrow(/\.env\.example/);
  expect(() => readAuthSecret({ NEXTAUTH_SECRET: "коротко" })).toThrow(/короткий/);
});
