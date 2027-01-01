import { expect, type Page, test } from "@playwright/test";

import { NAV_ITEMS } from "@/components/shared/app-shell/nav-items";
import messages from "@/messages/ru.json";
import { AGENT_IDS } from "@/seed/demo-agents";
import { AI_SERVICE_IDS } from "@/seed/demo-ai-services";
import { demoTaskId } from "@/seed/demo-data";
import { KNOWLEDGE_IDS } from "@/seed/demo-knowledge";
import { ROOM_IDS } from "@/seed/demo-rooms";
import { SPRINT_IDS } from "@/seed/demo-sprints";

import type { DemoName } from "./support/demo";
import { loginAs } from "./support/login";

const m = messages;
const room = m.Rooms.room;

/** Начало названия кнопки: дальше обычно идёт, к чему она относится, например «…: Тёмная тема». */
const beforeSubject = (template: string) => template.split("{")[0];

/**
 * Страницы и кнопки, которые на них меняют данные. Один список на двоих: владелец обязан видеть
 * каждую кнопку, наблюдатель — ни одной. data — текст из демо-данных: по нему видно, что страница
 * загрузилась. Без владельца тест не заметил бы, что кнопку переименовали.
 */
const PAGES: { path: string; data: string; actions: string[] }[] = [
  { path: "/tasks", data: "Тёмная тема", actions: [m.TaskForm.openButton] },
  {
    path: "/tasks?view=board",
    data: "Тёмная тема",
    actions: [beforeSubject(m.TaskBoard.statusMenu), beforeSubject(m.TaskBoard.dnd.handle)],
  },
  {
    path: "/tasks?view=backlog",
    data: "Тёмная тема",
    actions: [beforeSubject(m.Backlog.editRiceFor)],
  },
  {
    path: `/tasks/${demoTaskId(1)}`,
    data: "Упростить экран оплаты",
    actions: [m.TaskCard.edit.open],
  },
  {
    path: `/tasks/${demoTaskId(11)}`,
    data: "Сравнить конкурентов",
    actions: [m.TaskCard.case.create],
  },
  {
    path: "/dashboard/report",
    data: "Просроченные",
    actions: [m.Report.pdf.download],
  },
  { path: "/sprints", data: "Спринт 25", actions: [m.Sprints.newSprint] },
  {
    path: `/sprints/${SPRINT_IDS.current}`,
    data: "Обновить подсказки",
    actions: [
      m.Sprints.sprint.edit,
      m.Sprints.sprint.close.button,
      m.Sprints.sprint.add.button,
      beforeSubject(m.Sprints.sprint.tasks.remove),
    ],
  },
  // На этой вкладке кнопок нет и у владельца, кроме тех, что в шапке спринта.
  {
    path: `/sprints/${SPRINT_IDS.current}?view=days`,
    data: "Упростить экран оплаты",
    actions: [m.Sprints.sprint.edit, m.Sprints.sprint.close.button],
  },
  {
    path: `/sprints/${SPRINT_IDS.current}?view=burndown`,
    data: m.Sprints.sprint.burndown.title,
    actions: [m.Sprints.sprint.edit, m.Sprints.sprint.close.button],
  },
  { path: "/team", data: "Артём", actions: [m.Agents.workloadCheck.button] },
  {
    path: `/agents/${AGENT_IDS.analyst}`,
    data: "Аналитик метрик",
    actions: [m.Agents.pause, m.Agents.metricsCheck.button],
  },
  {
    path: `/ai-services/${AI_SERVICE_IDS.summary}`,
    data: "Краткое резюме обсуждения",
    actions: [m.AiServices.run],
  },
  { path: "/rooms", data: "Планирование релиза 2.0", actions: [m.Rooms.newRoom] },
  {
    path: `/rooms/${ROOM_IDS.release}`,
    data: "Планирование релиза 2.0",
    actions: [room.close.button, room.agenda.add.submit, room.vote.submit, room.decision.record],
  },
  {
    path: `/rooms/${ROOM_IDS.retro}`,
    data: "Ретро спринта 24",
    actions: [room.retro.add.submit, room.outcomes.toTask, room.outcomes.toCase],
  },
  { path: "/knowledge", data: "Договорённость: релиз 2.0", actions: [m.Knowledge.newEntry] },
  {
    path: `/knowledge/${KNOWLEDGE_IDS.caseComplaints}`,
    data: m.Knowledge.review.reviewed,
    actions: [m.Knowledge.form.edit, m.Knowledge.links.submit, m.Knowledge.review.unmark],
  },
  {
    path: `/knowledge/${KNOWLEDGE_IDS.release}`,
    data: m.Knowledge.review.notReviewed,
    actions: [m.Knowledge.form.edit, m.Knowledge.links.submit, m.Knowledge.review.mark],
  },
  { path: "/settings/team", data: "Артём", actions: [`${m.Settings.team.submit}:`] },
];

const button = (page: Page, name: string) => page.getByRole("button", { name });

/** Ждёт данные. Иначе «кнопки нет» значило бы «страница ещё не загрузилась». */
async function openLoaded(page: Page, { path, data }: { path: string; data: string }) {
  await page.goto(path);
  await expect(page.getByRole("main").getByText(data).first()).toBeVisible();
  await expect(page.getByText(m.Skeleton.loading)).toHaveCount(0);
}

async function login(page: Page, name: DemoName) {
  await loginAs(page, name, "/dashboard");
}

test("Денис открывает из меню все разделы", async ({ page }) => {
  await login(page, "denis");
  const menu = page.getByRole("navigation", { name: "Разделы" });
  for (const { href, label } of NAV_ITEMS) {
    await test.step(label, async () => {
      const link = menu.getByRole("link", { name: label });
      await link.click();
      await expect(page).toHaveURL(href);
      await expect(link).toHaveAttribute("aria-current", "page");
      await expect(page.getByRole("heading", { level: 1, name: label })).toBeVisible();
      await expect(page.getByRole("button", { name: m.ErrorState.retry })).toHaveCount(0);
    });
  }
});

test("владелец видит кнопки, которые меняют данные", async ({ page }) => {
  // Почти 20 страниц подряд: обычных 30 секунд на тест впритык.
  test.setTimeout(90_000);
  await login(page, "nikita");
  for (const target of PAGES) {
    await test.step(target.path, async () => {
      await openLoaded(page, target);
      for (const action of target.actions) await expect(button(page, action).first()).toBeVisible();
    });
  }
});

test("Денис на тех же страницах не видит ни одной из этих кнопок", async ({ page }) => {
  test.setTimeout(90_000);
  const allActions = [...new Set(PAGES.flatMap(({ actions }) => actions))];
  await login(page, "denis");
  for (const target of PAGES) {
    await test.step(target.path, async () => {
      await openLoaded(page, target);
      for (const action of allActions) await expect(button(page, action)).toHaveCount(0);
    });
  }
});
