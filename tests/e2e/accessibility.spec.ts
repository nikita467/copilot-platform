import { expect, test } from "@playwright/test";

import { type Theme, THEME_STORAGE_KEY } from "@/lib/theme";
import messages from "@/messages/ru.json";
import { AGENT_IDS } from "@/seed/demo-agents";
import { AI_SERVICE_IDS } from "@/seed/demo-ai-services";
import { demoTaskId, MEMBER_IDS } from "@/seed/demo-data";
import { KNOWLEDGE_IDS } from "@/seed/demo-knowledge";
import { ROOM_IDS } from "@/seed/demo-rooms";
import { SPRINT_IDS } from "@/seed/demo-sprints";

import { expectAccessible } from "./support/accessibility";
import { loginAs } from "./support/login";
import { uniqueName } from "./support/unique-name";

// Автопроверка находит только часть ошибок: контраст, подписи, роли, порядок заголовков.
// Остальное — по чек-листу docs/accessibility.md.

const SCREENS = [
  "/dashboard",
  "/dashboard/report",
  "/tasks",
  "/tasks?view=board",
  `/tasks?view=board&assignee=${MEMBER_IDS.artem}`,
  "/tasks?view=backlog",
  `/tasks/${demoTaskId(1)}`,
  // Закрытая: на её странице есть «Сделать разбор».
  `/tasks/${demoTaskId(11)}`,
  "/sprints",
  `/sprints/${SPRINT_IDS.current}`,
  `/sprints/${SPRINT_IDS.current}?view=days`,
  `/sprints/${SPRINT_IDS.current}?view=burndown`,
  `/sprints/${SPRINT_IDS.closed}`,
  `/sprints/${SPRINT_IDS.closed}?view=burndown`,
  "/team",
  "/agents",
  `/agents/${AGENT_IDS.analyst}`,
  "/ai-services",
  `/ai-services/${AI_SERVICE_IDS.summary}`,
  "/rooms",
  `/rooms/${ROOM_IDS.release}`,
  `/rooms/${ROOM_IDS.retro}`,
  "/knowledge",
  "/knowledge?view=graph",
  `/knowledge/${KNOWLEDGE_IDS.release}`,
  `/knowledge/${KNOWLEDGE_IDS.caseComplaints}`,
  "/settings",
  "/settings/team",
];

// Без анимаций: иначе контраст измерялся бы на полупрозрачном, ещё не появившемся окне.
test.use({ contextOptions: { reducedMotion: "reduce" } });

for (const theme of ["light", "dark"] satisfies Theme[]) {
  test.describe(`тема ${theme}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [
        THEME_STORAGE_KEY,
        theme,
      ] as const);
    });

    test("вход и все экраны без нарушений", async ({ page }) => {
      // Больше 20 экранов подряд: обычных 30 секунд на тест не хватит.
      test.setTimeout(180_000);
      await page.goto("/login");
      await expect(page.getByLabel(messages.Auth.email)).toBeVisible();
      await expect(page.locator("html")).toHaveClass(
        theme === "dark" ? /\bdark\b/ : /^(?!.*\bdark\b)/,
      );
      await expectAccessible(page, "/login");

      await loginAs(page, "nikita", "/dashboard");
      for (const screen of SCREENS) {
        await test.step(screen, async () => {
          await page.goto(screen);
          await expectAccessible(page, screen);
        });
      }
    });

    test("«Сделать разбор» на телефоне: ретро, задача и форма без нарушений", async ({ page }) => {
      const { outcomes } = messages.Rooms.room;
      const taskCase = messages.TaskCard.case;
      await loginAs(page, "nikita", "/dashboard");
      await page.setViewportSize({ width: 375, height: 667 });
      for (const [path, label, title] of [
        [`/rooms/${ROOM_IDS.retro}`, outcomes.toCase, outcomes.caseSheetTitle],
        [`/tasks/${demoTaskId(11)}`, taskCase.create, taskCase.sheetTitle],
      ]) {
        await page.goto(path);
        const create = page.getByRole("button", { name: label }).last();
        await expect(create).toBeVisible();
        await expectAccessible(page, `${path}, телефон`);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow).toBe(0);
        await create.click();
        await expect(page.getByRole("dialog", { name: title })).toBeVisible();
        await expectAccessible(page, `${path}, форма разбора`);
      }
    });

    test("список под колокольчиком без нарушений, на телефоне помещается в экран", async ({
      page,
    }) => {
      const t = messages.Notifications;
      await loginAs(page, "nikita", "/dashboard");
      for (const width of [1280, 375]) {
        await page.setViewportSize({ width, height: 667 });
        await page.getByRole("button", { name: new RegExp(`^${t.bell}`) }).click();
        const popover = page.getByRole("dialog", { name: t.recent });
        await expect(popover.getByRole("listitem").first()).toBeVisible();
        await expectAccessible(page, `колокольчик, ширина ${width}`);
        const box = await popover.boundingBox();
        expect(box?.x).toBeGreaterThanOrEqual(0);
        expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(width);
        expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(667);
        await page.keyboard.press("Escape");
        await expect(popover).toBeHidden();
      }
    });

    test("график остатка часов на телефоне без нарушений", async ({ page }) => {
      const path = `/sprints/${SPRINT_IDS.current}?view=burndown`;
      // Сначала вход: на узком экране нет меню пользователя, по которому его узнаёт loginAs.
      await loginAs(page, "denis", path);
      await page.setViewportSize({ width: 375, height: 667 });
      await expect(page.getByRole("table")).toBeVisible();
      await expectAccessible(page, `${path}, телефон`);
    });

    test("разбор и его форма на телефоне без нарушений", async ({ page }) => {
      const t = messages.Knowledge;
      const path = `/knowledge/${KNOWLEDGE_IDS.caseMockups}`;
      await loginAs(page, "nikita", path);
      await page.setViewportSize({ width: 375, height: 667 });
      await expect(page.getByRole("heading", { name: t.case.fields.problem })).toBeVisible();
      await expectAccessible(page, `${path}, телефон`);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBe(0);
      await page.getByRole("button", { name: t.form.edit }).click();
      const form = page.getByRole("dialog", { name: t.form.editTitle });
      await expect(form.getByLabel(t.case.fields.result)).toBeVisible();
      await expectAccessible(page, `${path}, форма`);
    });

    test("список с разборами на телефоне: длинный текст не растягивает страницу", async ({
      page,
    }) => {
      const t = messages.Knowledge;
      const title = uniqueName("Разбор с длинным словом");
      await loginAs(page, "alina", "/knowledge?type=case");
      await page.setViewportSize({ width: 375, height: 667 });
      await page.getByRole("button", { name: t.newEntry }).click();
      const form = page.getByRole("dialog", { name: t.form.createTitle });
      await form.getByLabel(t.form.fields.title).fill(title);
      await form.getByLabel(t.form.fields.type).selectOption(t.types.case);
      await form.getByLabel(t.case.fields.problem).fill("безпробелов".repeat(40));
      await form.getByRole("button", { name: t.form.createSubmit }).click();
      await expect(page).toHaveURL(/\/knowledge\/[0-9a-f-]{36}$/);

      await page.goto("/knowledge?type=case");
      const row = page.getByRole("main").getByRole("listitem").filter({ hasText: title });
      await expect(row.getByText(t.case.empty)).toHaveCount(2);
      // Каждое поле — ровно одна строка: подпись и текст рядом и одной высоты.
      for (const field of await row.locator("dl > div").all()) {
        const [label, value] = [
          await field.locator("dt").boundingBox(),
          await field.locator("dd").boundingBox(),
        ];
        expect(value?.y).toBe(label?.y);
        expect(value?.height).toBe(label?.height);
      }
      await expectAccessible(page, "/knowledge?type=case, телефон");
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBe(0);
    });

    test("форма задачи и ассистент без нарушений", async ({ page }) => {
      await loginAs(page, "nikita", "/tasks");
      await page.getByRole("button", { name: messages.TaskForm.openButton }).click();
      const form = page.getByRole("dialog", { name: messages.TaskForm.title });
      await expect(form.getByLabel(messages.TaskForm.fields.title)).toBeVisible();
      // Пустая форма: проверяем и вид ошибок у полей.
      await form.getByRole("button", { name: messages.TaskForm.submit }).click();
      await expect(form.getByText(messages.TaskForm.errors.titleRequired)).toBeVisible();
      await expectAccessible(page, "форма задачи");
      await page.keyboard.press("Escape");
      await expect(form).toBeHidden();

      await page.getByRole("button", { name: messages.Assistant.open }).click();
      const panel = page.getByRole("dialog", { name: messages.Assistant.title });
      await panel.getByRole("button", { name: messages.Assistant.scenarios.overdue }).click();
      await expect(panel.getByText(messages.Assistant.overdue.list)).toBeVisible();
      await expectAccessible(page, "панель ассистента");
    });
  });
}
