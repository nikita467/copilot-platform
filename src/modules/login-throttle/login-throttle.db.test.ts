import { randomBytes } from "node:crypto";

import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { closeDb, getDb } from "@/lib/db/client";
import { loadLocalEnv } from "@/lib/db/load-env";
import { loginThrottles } from "@/modules/login-throttle/schema";
import { registerLoginAttempt, registerLoginSuccess } from "@/modules/login-throttle/service";
import { LOGIN_ATTEMPT_LIMITS, type LoginSource } from "@/modules/login-throttle/types";

// Работает с настоящей базой: pnpm test:db. Таблица счётчиков в тестовой базе только наша.

loadLocalEnv();
vi.stubEnv("NEXTAUTH_SECRET", randomBytes(32).toString("base64"));

const NOW = new Date("2026-12-22T12:00:00Z");
const at = (minutes: number) => new Date(NOW.getTime() + minutes * 60 * 1000);

const EMAIL = "anna@x.example";
const HOME: LoginSource = { email: EMAIL, ip: "203.0.113.1" };
const { email_ip: PAIR, ip: PER_IP, email: PER_EMAIL } = LOGIN_ATTEMPT_LIMITS;

const attempt = (source: LoginSource = HOME, now = NOW) => registerLoginAttempt(source, now);

/** Несколько попыток подряд; возвращает ответы. */
async function repeat(count: number, sourceOf: (n: number) => LoginSource, now = NOW) {
  const results: string[] = [];
  for (let n = 0; n < count; n++) results.push(await attempt(sourceOf(n), now));
  return results;
}
const allowedIn = (results: string[]) => results.filter((result) => result === "allowed").length;

const rows = () => getDb().select().from(loginThrottles);
const attemptsOf = async (kind: string) =>
  (await rows()).filter((row) => row.kind === kind).map((row) => row.attempts);

const log = vi.spyOn(console, "warn").mockImplementation(() => {});

beforeEach(async () => {
  log.mockClear();
  await getDb().delete(loginThrottles);
});
afterAll(async () => {
  await getDb().delete(loginThrottles);
  log.mockRestore();
  vi.unstubAllEnvs();
  await closeDb();
});

describe("одна почта с одного адреса", () => {
  it("пять попыток можно, шестая закрывает вход", async () => {
    const results = await repeat(PAIR + 1, () => HOME);
    expect(results).toEqual([...Array(PAIR).fill("allowed"), "blocked"]);
  });

  it("другой адрес и другая почта при этом входят", async () => {
    await repeat(PAIR + 1, () => HOME);
    expect(await attempt({ ...HOME, ip: "203.0.113.2" })).toBe("allowed");
    expect(await attempt({ ...HOME, email: "boris@x.example" })).toBe("allowed");
  });

  it("пауза 15 минут от превышения; новые попытки её не продлевают", async () => {
    await repeat(PAIR, () => HOME);
    expect(await attempt(HOME, at(10))).toBe("blocked");
    expect(await attempt(HOME, at(20))).toBe("blocked");
    expect(await attempt(HOME, at(24.9))).toBe("blocked");
    expect(await attempt(HOME, at(25))).toBe("allowed");
  });

  it("окно прошло без превышения — счёт заново", async () => {
    await repeat(PAIR, () => HOME);
    expect(allowedIn(await repeat(PAIR + 1, () => HOME, at(15)))).toBe(PAIR);
  });

  it("одновременные попытки не обходят предел", async () => {
    const results = await Promise.all(Array.from({ length: 20 }, () => attempt()));
    expect(allowedIn(results)).toBe(PAIR);
  });
});

describe("общие пределы", () => {
  it("один адрес перебирает почты", async () => {
    const results = await repeat(PER_IP + 1, (n) => ({ ...HOME, email: `user${n}@x.example` }));
    expect(allowedIn(results)).toBe(PER_IP);
    expect(results.at(-1)).toBe("blocked");
  });

  it("одну почту подбирают с разных адресов", async () => {
    const results = await repeat(PER_EMAIL + 1, (n) => ({ ...HOME, ip: `198.51.100.${n}` }));
    expect(allowedIn(results)).toBe(PER_EMAIL);
    expect(results.at(-1)).toBe("blocked");
  });

  it("один адрес не может закрыть почту для всех", async () => {
    await repeat(PER_EMAIL * 2, () => HOME);
    expect(await attemptsOf("email")).toEqual([PAIR]);
    expect(await attempt({ ...HOME, ip: "203.0.113.9" })).toBe("allowed");
  });
});

describe("удачный вход", () => {
  it("забывает ошибки этой почты с этого адреса, общие счётчики сохраняет", async () => {
    await repeat(PAIR, () => HOME);
    await registerLoginSuccess(HOME);
    expect(await attemptsOf("email_ip")).toEqual([]);
    expect(await attemptsOf("ip")).toEqual([PAIR - 1]);
    expect(await attemptsOf("email")).toEqual([PAIR - 1]);
    expect(await attempt()).toBe("allowed");
  });

  it("сколько угодно удачных входов подряд не закрывают вход", async () => {
    for (let n = 0; n < PER_IP + 5; n++) {
      expect(await attempt()).toBe("allowed");
      await registerLoginSuccess(HOME);
    }
    expect(await attemptsOf("ip")).toEqual([0]);
  });
});

describe("хранение", () => {
  it("ни почты, ни адреса в таблице нет, хеши разных счётчиков разные", async () => {
    await attempt();
    const stored = await rows();
    expect(stored).toHaveLength(3);
    expect(new Set(stored.map((row) => row.keyHash)).size).toBe(3);
    expect(JSON.stringify(stored)).not.toMatch(/anna|x\.example|203\.0\.113/);
    for (const { keyHash } of stored) expect(keyHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("блокировка видна в логе сервера, без почты и адреса", async () => {
    await repeat(PAIR, () => HOME);
    expect(log).not.toHaveBeenCalled();
    await attempt();
    expect(log).toHaveBeenCalledOnce();
    expect(log.mock.calls.join()).toContain("email_ip");
    expect(log.mock.calls.join()).not.toMatch(/anna|203\.0\.113/);
  });

  it("истёкшие счётчики удаляются при следующем входе, действующие остаются", async () => {
    await attempt({ email: "old@x.example", ip: "192.0.2.1" });
    await attempt({ email: "fresh@x.example", ip: "192.0.2.2" }, at(10));
    await attempt(HOME, at(16));
    expect(await rows()).toHaveLength(6);
  });
});
