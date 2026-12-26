import { encode } from "next-auth/jwt";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { config, proxy } from "./proxy";

const SECRET = "test-only-".repeat(4);
const COOKIE = "next-auth.session-token";

beforeEach(() => {
  vi.stubEnv("NEXTAUTH_SECRET", SECRET);
  vi.stubEnv("NEXTAUTH_URL", "http://localhost:3000");
});
afterEach(() => vi.unstubAllEnvs());

const visit = (path: string, cookie?: string, method = "GET") =>
  proxy(
    new NextRequest(`http://localhost:3000${path}`, {
      method,
      headers: cookie ? { cookie: `${COOKIE}=${cookie}` } : {},
    }),
  );
const passes = (response: Response) => response.headers.get("x-middleware-next") === "1";

it("без входа страница ведёт на /login и помнит, куда человек шёл", async () => {
  const response = await visit("/tasks?view=board");
  expect(response.status).toBe(303);
  expect(response.headers.get("location")).toBe(
    "http://localhost:3000/login?callbackUrl=%2Ftasks%3Fview%3Dboard",
  );
  expect(passes(await visit("/tasks", undefined, "POST"))).toBe(false);
});

it("без входа API отвечает 401, а не страницей входа", async () => {
  const response = await visit("/api/search?q=a");
  expect(response.status).toBe(401);
  expect(await response.json()).toHaveProperty("error");
});

it("страница входа и адреса Auth.js открыты, похожие на них — нет", async () => {
  expect(passes(await visit("/login"))).toBe(true);
  expect(passes(await visit("/api/auth/csrf"))).toBe(true);
  expect(passes(await visit("/login-as-admin"))).toBe(false);
  expect(passes(await visit("/api/authors"))).toBe(false);
});

it("с действующей cookie пускает; с чужой подписью, просроченной или мусором — нет", async () => {
  const token = { sub: "u1" };
  expect(passes(await visit("/tasks", await encode({ token, secret: SECRET })))).toBe(true);

  const forged = await encode({ token, secret: "другой ключ".repeat(4) });
  const expired = await encode({ token, secret: SECRET, maxAge: -60 });
  for (const cookie of [forged, expired, "abc"]) {
    expect(passes(await visit("/tasks", cookie))).toBe(false);
  }
});

it("matcher: файлы страницы входа открыты, остальное проверяется", () => {
  const matcher = new RegExp(`^${config.matcher[0]}$`);
  for (const path of ["/_next/static/a.js", "/favicon.ico", "/theme-init.js"]) {
    expect(matcher.test(path)).toBe(false);
  }
  for (const path of ["/", "/tasks", "/api/search", "/unknown", "/theme-init.js/x"]) {
    expect(matcher.test(path)).toBe(true);
  }
});
