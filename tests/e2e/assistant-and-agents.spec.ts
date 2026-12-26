import { expect, type Page, test } from "@playwright/test";

import { fillTemplate } from "@/lib/fill-template";
import messages from "@/messages/ru.json";
import { AGENT_IDS } from "@/seed/demo-agents";
import { demoTaskId } from "@/seed/demo-data";
import { DEMO_PROPOSALS } from "@/seed/demo-proposals";

import { loginAs } from "./support/login";

/** Исполнитель на открытой карточке задачи. */
const assigneeOn = (page: Page) =>
  page
    .getByRole("main")
    .getByRole("term")
    .filter({ hasText: messages.TaskCard.fields.assignee })
    .first()
    .locator("xpath=following-sibling::dd[1]");

test.describe("предложение ассистента", () => {
  // Решение по предложению необратимо: повтор на тех же данных прошёл бы уже по-другому.
  test.describe.configure({ retries: 0 });

  test("Алина подтверждает предложение — у задачи меняется исполнитель", async ({ page }) => {
    const t = messages.Assistant;
    const { title } = DEMO_PROPOSALS[0];
    await loginAs(page, "alina", "/tasks");

    await page.getByRole("button", { name: t.open }).click();
    const panel = page.getByRole("dialog", { name: t.title });
    await panel.getByRole("button", { name: t.scenarios.overload }).click();
    const card = panel.getByRole("group", { name: title });
    await expect(card.getByText(t.needsConfirmation)).toBeVisible();
    // До подтверждения ничего не изменилось: это главное правило ассистента. Смотрим в соседней
    // вкладке: под открытой панелью страница скрыта от скринридера, и по ролям её не найти.
    const taskTab = await page.context().newPage();
    await taskTab.goto(`/tasks/${demoTaskId(5)}`);
    await expect(assigneeOn(taskTab)).toContainText("Артём");

    await card
      .getByRole("button", { name: fillTemplate(t.proposal.confirmFor, { title }) })
      .click();
    await expect(
      card.getByText(fillTemplate(t.proposal.confirmed, { name: "Алина", date: "" })),
    ).toBeVisible();

    await taskTab.reload();
    await expect(assigneeOn(taskTab)).toContainText("Никита");
  });
});

test("Никита ставит агента на паузу и включает обратно", async ({ page }) => {
  const t = messages.Agents;
  // Не планировщик нагрузки: без него ассистент в соседнем тесте не дал бы предложений.
  await loginAs(page, "nikita", `/agents/${AGENT_IDS.reporter}`);
  const main = page.getByRole("main");
  const pause = main.getByRole("button", { name: t.pause });
  const resume = main.getByRole("button", { name: t.resume });

  await pause.click();
  await expect(main.getByText(t.statusSaved.paused)).toBeVisible();
  await page.reload();
  await expect(main.getByText(t.status.paused, { exact: true })).toBeVisible();

  await resume.click();
  await expect(main.getByText(t.statusSaved.active)).toBeVisible();
  await page.reload();
  await expect(main.getByText(t.status.active, { exact: true })).toBeVisible();
  await expect(pause).toBeVisible();
});
