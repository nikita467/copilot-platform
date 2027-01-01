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

test("Алина пишет разбор: сначала проблема, результат позже", async ({ page }) => {
  const t = messages.Knowledge;
  const title = uniqueName("Разбор оплаты");
  await loginAs(page, "alina", "/knowledge");

  await page.getByRole("button", { name: t.newEntry }).click();
  const create = page.getByRole("dialog", { name: t.form.createTitle });
  await create.getByLabel(t.form.fields.title).fill(title);
  await create.getByLabel(t.form.fields.type).selectOption(t.types.case);
  await expect(create.getByLabel(t.form.fields.body, { exact: true })).toBeHidden();
  await create.getByRole("button", { name: t.form.createSubmit }).click();
  await expect(create.getByText(t.form.errors.problemRequired)).toBeVisible();
  await create.getByLabel(t.case.fields.problem).fill("Платёж не проходил с первого раза.");
  await create.getByRole("button", { name: t.form.createSubmit }).click();

  await expect(page).toHaveURL(/\/knowledge\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await expect(page.getByText(t.case.empty)).toHaveCount(2);

  await page.getByRole("button", { name: t.form.edit }).click();
  const edit = page.getByRole("dialog", { name: t.form.editTitle });
  await edit.getByLabel(t.case.fields.actions).fill("Увеличили время ожидания.");
  await edit.getByLabel(t.case.fields.result).fill("Жалоб больше нет.");
  await edit.getByRole("button", { name: t.form.editSubmit }).click();
  await expect(edit).toBeHidden();
  await page.reload();
  await expect(page.getByText("Жалоб больше нет.")).toBeVisible();
  await expect(page.getByText(t.case.empty)).toHaveCount(0);

  await page.goto("/knowledge?type=case");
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
