import { expect, test } from "@playwright/test";

import { fillTemplate } from "@/lib/fill-template";
import messages from "@/messages/ru.json";
import { KNOWLEDGE_IDS } from "@/seed/demo-knowledge";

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
  // Только видимые: в скрытой прошлой странице, списке записей, такие подписи тоже есть.
  const empty = page.getByText(t.case.empty).filter({ visible: true });
  await expect(empty).toHaveCount(2);

  await page.getByRole("button", { name: t.form.edit }).click();
  const edit = page.getByRole("dialog", { name: t.form.editTitle });
  await edit.getByLabel(t.case.fields.actions).fill("Увеличили время ожидания.");
  await edit.getByLabel(t.case.fields.result).fill("Жалоб больше нет.");
  await edit.getByRole("button", { name: t.form.editSubmit }).click();
  await expect(edit).toBeHidden();
  await page.reload();
  await expect(page.getByText("Жалоб больше нет.")).toBeVisible();
  await expect(empty).toHaveCount(0);

  await page.goto("/knowledge?type=case");
  await expect(page.getByRole("link", { name: title })).toBeVisible();
});

test("Никита проверяет свою запись: самопроверка видна, правка снимает отметку", async ({
  page,
}) => {
  const t = messages.Knowledge;
  const title = uniqueName("Решение о возвратах");
  await loginAs(page, "nikita", "/knowledge");
  await page.getByRole("button", { name: t.newEntry }).click();
  const create = page.getByRole("dialog", { name: t.form.createTitle });
  await create.getByLabel(t.form.fields.title).fill(title);
  await create.getByLabel(t.form.fields.body).fill("Возвращаем за три дня.");
  await create.getByRole("button", { name: t.form.createSubmit }).click();
  await expect(page).toHaveURL(/\/knowledge\/[0-9a-f-]{36}$/);

  const review = page.getByRole("region", { name: t.review.label });
  await expect(review.getByText(t.review.selfHint)).toBeVisible();
  await review.getByRole("button", { name: t.review.mark }).click();
  await expect(review.getByText(t.review.selfReviewed)).toBeVisible();
  await expect(review.getByRole("button", { name: t.review.unmark })).toBeFocused();

  await page.getByRole("button", { name: t.form.edit }).click();
  const edit = page.getByRole("dialog", { name: t.form.editTitle });
  await expect(edit.getByText(t.review.editHint)).toBeVisible();
  await edit.getByLabel(t.form.fields.body).fill("Возвращаем за один день.");
  await edit.getByRole("button", { name: t.form.editSubmit }).click();
  await expect(edit).toBeHidden();
  await expect(review.getByText(t.review.notReviewed)).toBeVisible();
  await expect(review.getByText(t.review.done)).toHaveCount(0);

  await review.getByRole("button", { name: t.review.mark }).click();
  await expect(review.getByText(t.review.selfReviewed)).toBeVisible();
  await page.goto("/knowledge");
  const row = page.getByRole("main").getByRole("listitem").filter({ hasText: title });
  await expect(row.getByText(t.review.selfReviewed)).toBeVisible();
});

test("Алина видит, кто проверил разбор, но кнопки отметки у неё нет", async ({ page }) => {
  const t = messages.Knowledge.review;
  await loginAs(page, "alina", `/knowledge/${KNOWLEDGE_IDS.caseComplaints}`);
  const review = page.getByRole("region", { name: t.label });
  await expect(review.getByText(t.reviewed)).toBeVisible();
  await expect(review.getByText("Никита")).toBeVisible();
  await expect(review.getByRole("button")).toHaveCount(0);
});

test("после перехода между записями у полей «Добавить связь» есть подписи", async ({ page }) => {
  const t = messages.Knowledge.links;
  await loginAs(page, "alina", `/knowledge/${KNOWLEDGE_IDS.caseMockups}`);
  const main = page.getByRole("main");
  const type = main.getByRole("combobox", { name: t.fields.type });
  await expect(type).toBeVisible();

  // Прошлую страницу Next.js оставляет скрытой в разметке: её форма не должна забрать подписи.
  await main.getByRole("link", { name: "Решение: новый онбординг в три шага" }).click();
  await expect(page).toHaveURL(`/knowledge/${KNOWLEDGE_IDS.onboarding}`);
  await expect(type).toBeVisible();
  const target = main.getByRole("combobox", { name: t.fields.target });
  for (const field of [type, target]) {
    // Ровно одна подпись: с одинаковыми id поле собирало бы и подписи скрытых форм.
    expect(await field.evaluate((select: HTMLSelectElement) => select.labels.length)).toBe(1);
  }

  // Ошибка ставит фокус на поле открытой страницы, а не скрытой.
  await main.getByRole("button", { name: t.submit, exact: true }).click();
  await expect(main.getByText(t.errors.target)).toBeVisible();
  await expect(target).toBeFocused();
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
