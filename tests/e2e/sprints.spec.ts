import { expect, type Page, test } from "@playwright/test";

import { fillTemplate } from "@/lib/fill-template";
import { formatFullDay } from "@/lib/format";
import messages from "@/messages/ru.json";
import { SPRINT_IDS } from "@/seed/demo-sprints";

import { expectAccessible } from "./support/accessibility";
import { loginAs } from "./support/login";
import { uniqueName } from "./support/unique-name";

const s = messages.Sprints;
const t = s.sprint;
const form = messages.TaskForm;
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

/** Своя задача: демо-задачи нужны другим тестам, они идут одновременно. */
async function createTask(page: Page, title: string): Promise<void> {
  await page.goto("/tasks");
  await button(page, form.openButton).click();
  const dialog = page.getByRole("dialog", { name: form.title });
  await dialog.getByLabel(form.fields.title).fill(title);
  await dialog.getByRole("button", { name: form.submit }).click();
  await expect(page.getByRole("link", { name: title })).toBeVisible();
}

test("владелец создаёт спринт, наполняет, правит и закрывает его", async ({ page }) => {
  test.setTimeout(90_000);
  const [kept, dropped] = [uniqueName("Останется"), uniqueName("Уберём")];
  const title = uniqueName("Спринт");
  await loginAs(page, "nikita", "/tasks");
  await createTask(page, kept);
  await createTask(page, dropped);

  await page.goto("/sprints");
  await button(page, s.newSprint).click();
  const create = page.getByRole("dialog", { name: s.form.createTitle });
  await create.getByRole("button", { name: s.form.create }).click();
  await expect(create.getByText(s.form.errors.titleRequired)).toBeVisible();
  await expectAccessible(page, "форма спринта с ошибками");
  await create.getByLabel(s.form.fields.title).fill(title);
  // Далеко от демо-спринтов: даты не пересекутся, в какой бы день ни шёл тест.
  await create.getByLabel(s.form.fields.startDate).fill("2090-01-02");
  await create.getByLabel(s.form.fields.endDate).fill("2090-01-15");
  await create.getByRole("button", { name: s.form.create }).click();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await expect(page.getByText(t.tasks.emptyPlan)).toBeVisible();

  await button(page, t.add.button).click();
  const add = page.getByRole("dialog", { name: t.add.title });
  await add.getByRole("button", { name: t.add.submit }).click();
  await expect(add.getByText(t.errors.pickTasks)).toBeVisible();
  await expectAccessible(page, "выбор задач");
  await add.getByRole("checkbox", { name: kept }).check();
  await add.getByRole("checkbox", { name: dropped }).check();
  await add.getByRole("button", { name: t.add.submit }).click();
  await expect(add).toBeHidden();
  await expect(page.getByText("Добавлены 2 задачи")).toBeVisible();

  await button(page, fillTemplate(t.tasks.remove, { title: dropped })).click();
  await expect(page.getByText(t.tasks.removed)).toBeVisible();
  const removed = page.getByRole("region", { name: t.removed.title });
  await expect(removed.getByRole("link", { name: dropped })).toBeVisible();

  await button(page, t.edit).click();
  const edit = page.getByRole("dialog", { name: s.form.editTitle });
  await edit.getByLabel(s.form.fields.goal).fill("Проверить спринты");
  await edit.getByRole("button", { name: s.form.save }).click();
  await expect(edit).toBeHidden();
  // Только видимое: в скрытой прошлой странице, списке спринтов, цель тоже могла обновиться.
  await expect(page.getByText("Проверить спринты").filter({ visible: true })).toBeVisible();

  // Из карточки задачи видно, в каком она спринте.
  await page.getByRole("link", { name: kept }).click();
  await page.getByRole("link", { name: title }).click();
  await button(page, t.close.button).click();
  await expect(page.getByText("Не доделано: 1 задача", { exact: false })).toBeVisible();
  await button(page, t.close.confirm).click();
  await expect(page.getByRole("heading", { name: title })).toBeFocused();
  await expect(page.getByText(t.closedNotice)).toBeVisible();
  await expect(page.getByText(t.tasks.unfinished, { exact: true })).toBeVisible();
  for (const name of [t.edit, t.close.button, t.add.button]) {
    await expect(button(page, name)).toHaveCount(0);
  }
});

test("участник добавляет задачи, но не создаёт и не закрывает спринт", async ({ page }) => {
  await loginAs(page, "alina", "/sprints");
  await expect(page.getByRole("link", { name: "Спринт 25", exact: true })).toBeVisible();
  await expect(button(page, s.newSprint)).toHaveCount(0);
  await expect(page.getByText(messages.Auth.readOnly)).toHaveCount(0);

  await page.goto(`/sprints/${SPRINT_IDS.current}`);
  await expect(button(page, t.add.button)).toBeVisible();
  for (const name of [t.edit, t.close.button]) await expect(button(page, name)).toHaveCount(0);
});

test("несуществующий спринт — «Спринт не найден»", async ({ page }) => {
  await loginAs(page, "alina", "/tasks");
  await page.goto("/sprints/a9000000-0000-4000-8000-999999999999");
  await expect(page.getByText(t.notFoundTitle)).toBeVisible();
});

test("по дням: день выбирают в ленте, он остаётся в адресе", async ({ page }) => {
  await loginAs(page, "denis", `/sprints/${SPRINT_IDS.current}`);
  await page.getByRole("link", { name: t.views.days }).click();
  const strip = page.getByRole("navigation", { name: t.days.strip });
  const selected = strip.locator('[aria-current="true"]');
  await expect(selected).toHaveAccessibleName(new RegExp(t.days.today));
  await expect(page.getByRole("heading", { name: "Алина" })).toBeVisible();

  // Спринт начался неделю назад или раньше: первый день всегда прошедший.
  const first = strip.getByRole("link").first();
  const href = (await first.getAttribute("href")) ?? "";
  const day = new URL(href, page.url()).searchParams.get("day") ?? "";
  await first.click();
  await expect(page.getByRole("heading", { name: formatFullDay(day) })).toBeVisible();
  await expect(page).toHaveURL(/view=days&day=\d{4}-\d{2}-\d{2}$/);
  await page.reload();
  await expect(first).toHaveAttribute("aria-current", "true");

  await page.goto(`/sprints/${SPRINT_IDS.current}?view=days&day=1999-01-01`);
  await expect(selected).toHaveAccessibleName(new RegExp(t.days.today));
});

test("остаток часов: таблица по рабочим дням, на телефоне страница не едет вбок", async ({
  page,
}) => {
  await loginAs(page, "denis", `/sprints/${SPRINT_IDS.current}`);
  await page.getByRole("link", { name: t.views.burndown }).click();
  await expect(page).toHaveURL(/view=burndown$/);
  // Две недели — десять рабочих дней и строка заголовков.
  await expect(page.getByRole("table").getByRole("row")).toHaveCount(11);

  for (const width of [1280, 375]) {
    await page.setViewportSize({ width, height: 720 });
    const extra = await page.evaluate(() => {
      const { scrollWidth, clientWidth } = document.documentElement;
      return scrollWidth - clientWidth;
    });
    expect.soft(extra, `ширина ${width}`).toBe(0);
  }
});
