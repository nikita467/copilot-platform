import { expect, type Page, test } from "@playwright/test";

import messages from "@/messages/ru.json";
import type { TaskStatus } from "@/modules/tasks/task-status";
import { MEMBER_IDS } from "@/seed/demo-data";

import { loginAs } from "./support/login";
import { uniqueName } from "./support/unique-name";

const t = messages.TaskBoard;
const form = messages.TaskForm;
const BOARD = "/tasks?view=board";

// Вся доска целиком на экране: перетаскивание не зависит от прокрутки.
test.use({ viewport: { width: 1600, height: 1600 } });

/** Создаёт задачу «К выполнению» через форму и открывает доску. */
async function createTask(page: Page, title: string, assigneeId?: string): Promise<void> {
  await loginAs(page, "alina", "/tasks");
  await page.getByRole("button", { name: form.openButton }).click();
  const dialog = page.getByRole("dialog", { name: form.title });
  await dialog.getByLabel(form.fields.title).fill(title);
  if (assigneeId) await dialog.getByLabel(form.fields.assigneeId).selectOption(assigneeId);
  await dialog.getByRole("button", { name: form.submit }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("link", { name: title })).toBeVisible();
  await page.goto(BOARD);
}

const column = (page: Page, status: TaskStatus) =>
  page.getByRole("region", { name: new RegExp(`^${messages.TaskStatus[status]}`) });
const cardIn = (page: Page, status: TaskStatus, title: string) =>
  column(page, status).getByRole("article").filter({ hasText: title });
const handleOf = (page: Page, title: string) =>
  page.getByRole("button", { name: t.dnd.handle.replace("{title}", title) });

/** Перенос сохранён: сервер ответил, и после обновления страницы карточка на новом месте. */
async function expectMoved(page: Page, title: string, status: TaskStatus): Promise<void> {
  const text = t.moved.replace("{title}", title).replace("{status}", messages.TaskStatus[status]);
  await expect(page.getByRole("status").filter({ hasText: text })).toBeVisible();
  await page.reload();
  await expect(cardIn(page, status, title)).toBeVisible();
  await expect(cardIn(page, "todo", title)).toHaveCount(0);
}

/**
 * Ждёт, пока браузер перерисует экран. dnd-kit начинает слушать стрелки сразу после того, как
 * объявит «карточка взята», и нажатие в тот же миг теряется. Человек так не успеет, а тест успевал.
 */
async function nextPaint(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
}

test("новая задача появляется в «К выполнению», мышью её можно перенести в работу", async ({
  page,
}) => {
  const title = uniqueName("Задача для мыши");
  await createTask(page, title);
  await expect(cardIn(page, "todo", title)).toBeVisible();

  // Настоящие движения мыши: перенос начинается только после сдвига на несколько пикселей.
  await handleOf(page, title).hover();
  await page.mouse.down();
  const target = await column(page, "in_progress").getByRole("heading", { level: 2 }).boundingBox();
  if (!target) throw new Error("Колонки «В работе» нет на экране");
  await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 15 });
  await page.mouse.up();

  await expectMoved(page, title, "in_progress");
});

test("с клавиатуры: карточку переносят стрелкой, фокус остаётся на ней", async ({ page }) => {
  const title = uniqueName("Задача для клавиатуры");
  await createTask(page, title);

  await handleOf(page, title).focus();
  await page.keyboard.press("Space");
  // Ждём голосовые подсказки, как ждал бы их человек со скринридером.
  await expect(
    page.getByText(t.dnd.over.replace("{status}", messages.TaskStatus.todo)),
  ).toBeAttached();
  await nextPaint(page);
  await page.keyboard.press("ArrowRight");
  await expect(
    page.getByText(t.dnd.over.replace("{status}", messages.TaskStatus.in_progress)),
  ).toBeAttached();
  await page.keyboard.press("Space");

  await expect(cardIn(page, "in_progress", title)).toBeVisible();
  await expect(handleOf(page, title)).toBeFocused();
  await expectMoved(page, title, "in_progress");
});

test("с клавиатуры: статус меняется через меню карточки", async ({ page }) => {
  const title = uniqueName("Задача для меню");
  await createTask(page, title);

  const menuButton = page.getByRole("button", { name: t.statusMenu.replace("{title}", title) });
  await menuButton.focus();
  await page.keyboard.press("Enter");
  const done = page.getByRole("menuitemradio", { name: messages.TaskStatus.done });
  await expect(done).toBeVisible();
  while (!(await done.evaluate((item) => item === document.activeElement))) {
    await page.keyboard.press("ArrowDown");
  }
  await page.keyboard.press("Enter");

  await expect(menuButton).toBeFocused();
  await expectMoved(page, title, "done");
});

const assigneeFilter = (page: Page) =>
  page.getByRole("navigation", { name: messages.TasksPage.assigneeFilterLabel });

test("фильтр по исполнителю держится после переноса карточки и в списке", async ({ page }) => {
  const title = uniqueName("Задача Марии");
  await createTask(page, title, MEMBER_IDS.maria);
  const others = page.getByRole("article").filter({ hasText: "Push-уведомления" });
  await expect(others).toBeVisible();

  const maria = assigneeFilter(page).getByRole("link", { name: "Мария" });
  await maria.focus();
  await page.keyboard.press("Enter");
  await expect(maria).toHaveAttribute("aria-current", "true");
  await expect(maria).toBeFocused();
  await expect(others).toHaveCount(0);

  await page.getByRole("button", { name: t.statusMenu.replace("{title}", title) }).click();
  await page.getByRole("menuitemradio", { name: messages.TaskStatus.review }).click();
  await expectMoved(page, title, "review");
  await expect(maria).toHaveAttribute("aria-current", "true");
  await expect(others).toHaveCount(0);

  await page.getByRole("link", { name: messages.TasksPage.viewList, exact: true }).click();
  await expect(page).toHaveURL(`/tasks?assignee=${MEMBER_IDS.maria}`);
  await expect(page.getByRole("link", { name: title })).toBeVisible();
});

test("наблюдатель тоже может отфильтровать доску", async ({ page }) => {
  await loginAs(page, "denis", BOARD);
  await assigneeFilter(page).getByRole("link", { name: "Денис" }).click();
  await expect(page).toHaveURL(`${BOARD}&assignee=${MEMBER_IDS.denis}`);
  const cards = page.getByRole("article");
  await expect(cards.filter({ hasText: "Регресс-тестирование платежей" })).toBeVisible();
  await expect(cards.filter({ hasText: "Push-уведомления" })).toHaveCount(0);
});

test("вбок листается сама доска и таблица, а не вся страница", async ({ page }) => {
  await loginAs(page, "nikita", "/tasks");
  for (const width of [1280, 375]) {
    await page.setViewportSize({ width, height: 720 });
    for (const path of ["/tasks", "/tasks?view=board"]) {
      await page.goto(path);
      await expect(page.getByRole("main").getByText("Тёмная тема").first()).toBeVisible();
      const extra = await page.evaluate(() => {
        const { scrollWidth, clientWidth } = document.documentElement;
        return scrollWidth - clientWidth;
      });
      expect.soft(extra, `${path}, ширина ${width}`).toBe(0);
    }
  }
});
