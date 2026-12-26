import { describe, expect, it } from "vitest";

import { DEFAULT_SCRYPT_PARAMS, hashPassword, verifyPassword } from "@/modules/auth/password";

// Дешёвые параметры: проверяем правильность, а не стойкость. Один тест — с настоящими.
const CHEAP = { N: 2 ** 10, r: 8, p: 1 };
const PASSWORD = "демо-пароль для теста";

describe("hashPassword и verifyPassword", () => {
  it("верный пароль подходит, неверный — нет", async () => {
    const hash = await hashPassword(PASSWORD, CHEAP);
    expect(await verifyPassword(PASSWORD, hash)).toBe(true);
    expect(await verifyPassword(`${PASSWORD} `, hash)).toBe(false);
    expect(await verifyPassword("", hash)).toBe(false);
  });

  it("в хеше нет пароля, а соль каждый раз новая", async () => {
    const first = await hashPassword(PASSWORD, CHEAP);
    const second = await hashPassword(PASSWORD, CHEAP);
    expect(first).not.toContain(PASSWORD);
    expect(first).not.toBe(second);
    expect(first).toMatch(/^scrypt\$1024\$8\$1\$[\w+/=]+\$[\w+/=]+$/);
  });

  it("параметры берутся из самого хеша: старые хеши проверяются и после смены настроек", async () => {
    const hash = await hashPassword(PASSWORD, { N: 2 ** 11, r: 4, p: 2 });
    expect(await verifyPassword(PASSWORD, hash)).toBe(true);
  });

  it("одинаково понимает разные способы записать одну и ту же букву (й)", async () => {
    const composed = "пароль й";
    const decomposed = "пароль \u0438\u0306";
    const hash = await hashPassword(composed, CHEAP);
    expect(await verifyPassword(decomposed, hash)).toBe(true);
  });

  it("испорченный или чужой хеш — «не подходит», без исключения", async () => {
    const hash = await hashPassword(PASSWORD, CHEAP);
    const broken = [
      "",
      PASSWORD,
      hash.replace("scrypt", "bcrypt"),
      hash.split("$").slice(0, 5).join("$"),
      hash.replace("$1024$", "$abc$"),
      `${hash.slice(0, -8)}AAAA`,
    ];
    for (const stored of broken) {
      expect(await verifyPassword(PASSWORD, stored)).toBe(false);
    }
  });

  it("по умолчанию — параметры OWASP (N = 2^17), и с ними всё работает", async () => {
    const hash = await hashPassword(PASSWORD);
    expect(hash.startsWith(`scrypt$${DEFAULT_SCRYPT_PARAMS.N}$8$1$`)).toBe(true);
    expect(await verifyPassword(PASSWORD, hash)).toBe(true);
  });
});
