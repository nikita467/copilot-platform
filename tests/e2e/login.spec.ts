import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

import { fillTemplate } from "@/lib/fill-template";
import messages from "@/messages/ru.json";
import { LOGIN_ATTEMPT_LIMITS, LOGIN_WINDOW_MINUTES } from "@/modules/login-throttle/types";

import { demoPassword, demoUser } from "./support/demo";
import { loginError, submitLogin, userMenu } from "./support/login";

const t = messages.Auth;
const alina = demoUser("alina");

test("закрытая страница ведёт на вход, а после входа открывается именно она", async ({ page }) => {
  await page.goto("/tasks?view=backlog");
  await expect(page).toHaveURL(/\/login\?callbackUrl=/);
  await expect(page.getByRole("heading", { level: 1, name: t.title })).toBeVisible();

  await submitLogin(page, alina.email, demoPassword());

  await expect(page).toHaveURL("/tasks?view=backlog");
  await expect(userMenu(page, "alina")).toBeVisible();
});

test("неверный пароль: понятная ошибка, фокус на пароле, войти можно со второго раза", async ({
  page,
}) => {
  await page.goto("/login");
  await submitLogin(page, alina.email, "неверный пароль");

  await expect(loginError(page, t.errors.invalid)).toBeVisible();
  await expect(page.getByLabel(t.password)).toBeFocused();

  await submitLogin(page, alina.email, demoPassword());
  await expect(page).toHaveURL("/dashboard");
});

test("после выхода закрытые страницы снова просят войти", async ({ page }) => {
  await page.goto("/login");
  await submitLogin(page, alina.email, demoPassword());
  await expect(page).toHaveURL("/dashboard");

  await userMenu(page, "alina").click();
  await page.getByRole("menuitem", { name: t.logout }).click();
  await expect(page).toHaveURL(/\/login/);

  await page.goto("/team");
  await expect(page).toHaveURL(/\/login\?callbackUrl=/);
});

test("после пяти ошибок вход закрывается на время", async ({ page }) => {
  // Выдуманная почта, каждый раз новая: блокировка не заденет другие тесты и повторный запуск.
  const email = `${randomUUID()}@kvarta.example`;
  await page.goto("/login");

  for (let attempt = 0; attempt < LOGIN_ATTEMPT_LIMITS.email_ip; attempt++) {
    // Ждём ответа на каждую попытку: текст ошибки у них одинаковый, по нему попытки не различить.
    const answer = page.waitForResponse("**/api/auth/callback/credentials");
    await submitLogin(page, email, "неверный пароль");
    await answer;
    await expect(loginError(page, t.errors.invalid)).toBeVisible();
  }

  await submitLogin(page, email, "неверный пароль");
  const blocked = fillTemplate(t.errors.blocked, { minutes: LOGIN_WINDOW_MINUTES });
  await expect(loginError(page, blocked)).toBeVisible();
});
