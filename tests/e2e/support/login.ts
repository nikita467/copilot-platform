import { expect, type Page } from "@playwright/test";

import { fillTemplate } from "@/lib/fill-template";
import messages from "@/messages/ru.json";
import { LOGIN_PATH } from "@/modules/auth/login-path";

import { type DemoName, demoPassword, demoUser } from "./demo";

const t = messages.Auth;

/** Заполняет и отправляет открытую форму входа. Что произошло дальше, проверяет сам тест. */
export async function submitLogin(page: Page, email: string, password: string): Promise<void> {
  await page.getByLabel(t.email).fill(email);
  await page.getByLabel(t.password).fill(password);
  await page.getByRole("button", { name: t.submit }).click();
}

/** Ошибка формы. Фильтр нужен, потому что у Next.js на странице есть свой пустой role="alert". */
export function loginError(page: Page, text: string) {
  return page.getByRole("alert").filter({ hasText: text });
}

/** Кнопка меню пользователя в шапке: видна — значит, вошёл именно этот человек. */
export function userMenu(page: Page, name: DemoName) {
  return page.getByRole("button", {
    name: fillTemplate(t.userMenu, { name: demoUser(name).name }),
  });
}

/** Входит под демо-человеком и оставляет его на странице path. */
export async function loginAs(page: Page, name: DemoName, path: string): Promise<void> {
  await page.goto(LOGIN_PATH);
  await submitLogin(page, demoUser(name).email, demoPassword());
  await expect(userMenu(page, name)).toBeVisible();
  await page.goto(path);
}
