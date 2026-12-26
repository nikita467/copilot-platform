import { describe, expect, it } from "vitest";

import { AFTER_LOGIN_PATH, buildLoginHref, safeCallbackPath } from "@/modules/auth/login-path";

describe("safeCallbackPath", () => {
  it("путь внутри приложения сохраняет вместе с параметрами", () => {
    expect(safeCallbackPath("/tasks?view=board&sort=rice")).toBe("/tasks?view=board&sort=rice");
    expect(safeCallbackPath("/rooms/1#agenda")).toBe("/rooms/1#agenda");
  });

  it.each([
    "https://evil.example/tasks",
    "//evil.example",
    "/\\evil.example",
    "/\t/evil.example",
    "/.//evil.example",
    "javascript:alert(1)",
    "tasks",
    "",
    undefined,
    ["/tasks", "/team"],
  ])("чужой или непонятный адрес %j — на дашборд", (raw) => {
    expect(safeCallbackPath(raw)).toBe(AFTER_LOGIN_PATH);
  });

  it("на страницу входа и в API не возвращает", () => {
    expect(safeCallbackPath("/login?callbackUrl=/tasks")).toBe(AFTER_LOGIN_PATH);
    expect(safeCallbackPath("/api/search?q=a")).toBe(AFTER_LOGIN_PATH);
  });
});

it("buildLoginHref помнит страницу, а дашборд в адрес не пишет", () => {
  expect(buildLoginHref("/tasks?view=board")).toBe("/login?callbackUrl=%2Ftasks%3Fview%3Dboard");
  expect(buildLoginHref("/dashboard")).toBe("/login");
});
