import { beforeEach, expect, it, vi } from "vitest";

import { authorizeLogin } from "@/modules/auth/auth-options";
import { LOGIN_BLOCKED, LOGIN_UNAVAILABLE } from "@/modules/auth/login-errors";
import { logIn } from "@/modules/auth/login-service";

vi.mock("@/modules/auth/login-service", () => ({ logIn: vi.fn() }));
const verify = vi.mocked(logIn);
const REQUEST = { headers: { "x-forwarded-for": "203.0.113.1" } };

beforeEach(() => {
  verify.mockReset();
});

const INPUT = { email: " Anna@X.example ", password: "пароль" };

it("верный вход: в cookie уйдёт только id пользователя", async () => {
  verify.mockResolvedValue({
    userId: "u1",
    memberId: "m1",
    name: "Анна",
    email: "anna@x.example",
    role: "member",
  });
  expect(await authorizeLogin(INPUT, REQUEST)).toEqual({ id: "u1" });
  expect(verify).toHaveBeenCalledWith(
    { email: "anna@x.example", password: "пароль" },
    "203.0.113.1",
    expect.any(Date),
  );
});

it("неверные данные — null; то, что не прошло схему, до сервиса не доходит", async () => {
  verify.mockResolvedValue(null);
  expect(await authorizeLogin(INPUT, REQUEST)).toBeNull();
  verify.mockClear();
  expect(await authorizeLogin({ email: "не почта", password: "x" }, REQUEST)).toBeNull();
  expect(await authorizeLogin(undefined, REQUEST)).toBeNull();
  expect(verify).not.toHaveBeenCalled();
});

it("сбой базы — код без подробностей", async () => {
  vi.spyOn(console, "error").mockImplementationOnce(() => {});
  verify.mockRejectedValue(new Error("connect ECONNREFUSED 5432"));
  await expect(authorizeLogin(INPUT, REQUEST)).rejects.toThrow(new Error(LOGIN_UNAVAILABLE));
});

it("слишком много попыток — свой код, это не сбой", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  verify.mockResolvedValue("blocked");
  await expect(authorizeLogin(INPUT, REQUEST)).rejects.toThrow(new Error(LOGIN_BLOCKED));
  expect(log).not.toHaveBeenCalled();
  log.mockRestore();
});

it("запрос без заголовков не ломает вход", async () => {
  verify.mockResolvedValue(null);
  expect(await authorizeLogin(INPUT, {})).toBeNull();
  expect(verify).toHaveBeenCalledWith(expect.anything(), "unknown", expect.any(Date));
});
