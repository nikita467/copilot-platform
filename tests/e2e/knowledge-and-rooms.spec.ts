import { expect, test } from "@playwright/test";

import { fillTemplate } from "@/lib/fill-template";
import messages from "@/messages/ru.json";

import { loginAs } from "./support/login";
import { uniqueName } from "./support/unique-name";

test("Алина добавляет запись в базу знаний", async ({ page }) => {
  const t = messages.Knowledge;
  const title = uniqueName("Договорённость о проверке");
  const body = "Проверяем оплату на телефоне перед каждым релизом.";
  await loginAs(page, "alina", "/knowledge");

  await page.getByRole("button", { name: t.newEntry }).click();
  const dialog = page.getByRole("dialog", { name: t.form.createTitle });
  await dialog.getByLabel(t.form.fields.title).fill(title);
  await dialog.getByLabel(t.form.fields.type).selectOption(t.types.agreement);
  await dialog.getByLabel(t.form.fields.body).fill(body);
  await dialog.getByRole("button", { name: t.form.createSubmit }).click();

  await expect(page).toHaveURL(/\/knowledge\/[0-9a-f-]{36}$/);
  await page.reload();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await expect(page.getByText(body)).toBeVisible();

  await page.goto("/knowledge");
  await expect(page.getByRole("link", { name: title })).toBeVisible();
});

test("Алина создаёт комнату: она ведущая, Мария приглашена", async ({ page }) => {
  const t = messages.Rooms;
  const title = uniqueName("Груминг оплаты");
  await loginAs(page, "alina", "/rooms");

  await page.getByRole("button", { name: t.newRoom }).click();
  const dialog = page.getByRole("dialog", { name: t.form.title });
  await dialog.getByLabel(t.form.fields.title).fill(title);
  await dialog.getByLabel(t.form.fields.type).selectOption(t.types.grooming);
  await dialog.getByRole("checkbox", { name: "Мария" }).check();
  await dialog.getByRole("button", { name: t.form.submit }).click();

  await expect(page).toHaveURL(/\/rooms\/[0-9a-f-]{36}$/);
  await page.reload();
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { name: title })).toBeVisible();
  await expect(main.getByText(fillTemplate(t.facilitator, { name: "Алина" }))).toBeVisible();
  await expect(main.getByText("Мария", { exact: true })).toBeVisible();

  await page.goto("/rooms");
  await expect(page.getByRole("link", { name: title })).toBeVisible();
});
