import { beforeEach, describe, expect, it, vi } from "vitest";

import { hashPassword, verifyPassword } from "@/modules/auth/password";
import { verifyCredentials } from "@/modules/auth/service";
import { findLoginByEmail, type LoginRecord } from "@/modules/users/repository";

vi.mock("@/modules/users/repository", () => ({ findLoginByEmail: vi.fn() }));
// Настоящий scrypt, но дешёвый: здесь проверяем логику сервиса, а не стойкость хеша.
vi.mock("@/modules/auth/password", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/modules/auth/password")>();
  return {
    ...real,
    hashPassword: vi.fn((password: string) =>
      real.hashPassword(password, { N: 2 ** 10, r: 8, p: 1 }),
    ),
    verifyPassword: vi.fn(real.verifyPassword),
  };
});

const PASSWORD = "верный пароль демо";

async function record(overrides: Partial<LoginRecord> = {}): Promise<LoginRecord> {
  return {
    userId: "u1",
    memberId: "m1",
    name: "Анна",
    email: "anna@x.example",
    role: "member",
    passwordHash: await hashPassword(PASSWORD),
    ...overrides,
  };
}

beforeEach(() => {
  vi.mocked(verifyPassword).mockClear();
});

describe("verifyCredentials", () => {
  it("верный пароль: участник и роль, без хеша пароля", async () => {
    vi.mocked(findLoginByEmail).mockResolvedValue(await record());

    const user = await verifyCredentials({ email: "anna@x.example", password: PASSWORD });

    expect(user).toEqual({
      userId: "u1",
      memberId: "m1",
      name: "Анна",
      email: "anna@x.example",
      role: "member",
    });
    expect(user).not.toHaveProperty("passwordHash");
  });

  it("неверный пароль: null", async () => {
    vi.mocked(findLoginByEmail).mockResolvedValue(await record());
    await expect(
      verifyCredentials({ email: "anna@x.example", password: "не тот" }),
    ).resolves.toBeNull();
  });

  it("неизвестная почта: null, но пароль всё равно проверяется — по времени ответа почту не угадать", async () => {
    vi.mocked(findLoginByEmail).mockResolvedValue(undefined);
    await expect(
      verifyCredentials({ email: "nobody@x.example", password: PASSWORD }),
    ).resolves.toBeNull();
    expect(verifyPassword).toHaveBeenCalledTimes(1);
  });

  it("у пользователя нет пароля (вход только другим способом): null, и тоже с проверкой", async () => {
    vi.mocked(findLoginByEmail).mockResolvedValue(await record({ passwordHash: null }));
    await expect(
      verifyCredentials({ email: "anna@x.example", password: PASSWORD }),
    ).resolves.toBeNull();
    expect(verifyPassword).toHaveBeenCalledTimes(1);
  });
});
