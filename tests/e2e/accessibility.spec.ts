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
  "/notifications",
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
      // Панель проявляется плавно: на полупрозрачной контраст был бы ниже настоящего.
      await expect(form).toHaveCSS("opacity", "1");
      await expectAccessible(page, `${path}, форма`);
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
