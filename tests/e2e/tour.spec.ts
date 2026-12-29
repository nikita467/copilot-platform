import { expect, type Page, test } from "@playwright/test";

import { fillTemplate } from "@/lib/fill-template";
import { type Theme, THEME_STORAGE_KEY } from "@/lib/theme";
import messages from "@/messages/ru.json";
import { STEP_BLOCKS, TOUR_STEPS, type TourStep } from "@/modules/tour/steps";

import { expectAccessible } from "./support/accessibility";
import { takeDatabaseSnapshot } from "./support/database-snapshot";
import { demoPassword, demoUser } from "./support/demo";
import { makeDemoProposalPending } from "./support/pending-proposal";
import { loginAs, submitLogin, userMenu } from "./support/login";

// По очереди: вход соседнего теста записал бы попытку в базу во время сверки.
test.describe.configure({ mode: "default" });
test.use({ contextOptions: { reducedMotion: "reduce" } });

const t = messages.Tour;
const tour = (page: Page) => page.getByRole("region", { name: t.label });
const button = (page: Page, name: string) => tour(page).getByRole("button", { name, exact: true });

/** Шаг открыт: фокус на заголовке, блок обведён, его начало на экране и не под карточкой. */
async function expectStep(page: Page, step: TourStep): Promise<void> {
  const heading = tour(page).getByRole("heading", { name: t.steps[step].title });
  await expect(heading).toBeFocused();
  await expect(
    tour(page).getByText(
      fillTemplate(t.progress, { step: TOUR_STEPS.indexOf(step) + 1, total: TOUR_STEPS.length }),
    ),
  ).toBeVisible();

  const block = page.locator(`[data-tour="${STEP_BLOCKS[step]}"]:visible`);
  await expect(block).toHaveCSS("outline-style", "solid");
  await expect
    .poll(async () => {
      const [blockBox, cardBox, headerBox] = await Promise.all([
        block.boundingBox(),
        tour(page).boundingBox(),
        page.getByRole("banner").boundingBox(),
      ]);
      if (!blockBox || !cardBox || !headerBox) return "нет на экране";
      if (blockBox.y < headerBox.y + headerBox.height) return "под шапкой";
      const separated =
        blockBox.x + blockBox.width <= cardBox.x || cardBox.y >= blockBox.y + MIN_VISIBLE;
      const small = cardBox.y >= blockBox.y + blockBox.height;
      return separated || small ? "видно" : "под карточкой";
    }, step)
    .toBe("видно");
}

/** Сколько точек от верха блока обязаны быть видны; высокие блоки целиком не поместятся. */
const MIN_VISIBLE = 120;

async function start(page: Page): Promise<void> {
  await page.getByRole("button", { name: t.start }).click();
}

test("Никита проходит экскурсию, и в базе ничего не меняется", async ({ page }) => {
  test.setTimeout(90_000);
  await loginAs(page, "nikita", "/dashboard");
  const before = await takeDatabaseSnapshot();
  const writes: string[] = [];
  page.on("request", (request) => {
    if (request.method() !== "GET") writes.push(`${request.method()} ${request.url()}`);
  });

  await start(page);
  for (const step of TOUR_STEPS) {
    await expectStep(page, step);
    if (step === "confirm") {
      await button(page, t.example.confirm).click();
      await expect(tour(page).getByText(t.example.result.confirm)).toBeFocused();
      await expect(tour(page).getByText(t.example.result.confirm)).toBeInViewport({ ratio: 1 });
    }
    if (step !== TOUR_STEPS.at(-1)) await button(page, t.next).click();
  }
  await button(page, t.finish).click();
  await expect(tour(page)).toHaveCount(0);
  await expect(page).toHaveURL(/\/dashboard\/report$/);

  expect(writes).toEqual([]);
  expect(await takeDatabaseSnapshot()).toEqual(before);
});

test("с клавиатуры: вперёд, назад, Esc; фокус возвращается на кнопку", async ({ page }) => {
  await loginAs(page, "nikita", "/dashboard");
  const startButton = page.getByRole("button", { name: t.start });
  await startButton.focus();
  await page.keyboard.press("Enter");
  await expectStep(page, "conversion");

  await page.keyboard.press("Tab");
  await expect(button(page, t.next)).toBeFocused();
  await page.keyboard.press("Space");
  await expectStep(page, "board");

  await page.keyboard.press("Tab");
  await expect(button(page, t.back)).toBeFocused();
  await page.keyboard.press("Enter");
  await expectStep(page, "conversion");

  await page.keyboard.press("Escape");
  await expect(tour(page)).toHaveCount(0);
  await expect(startButton).toBeFocused();
});

test("обновление страницы и «Назад» в браузере сохраняют шаг, меню закрывает", async ({ page }) => {
  await loginAs(page, "nikita", "/dashboard");
  await start(page);
  await expectStep(page, "conversion");
  await button(page, t.next).click();
  await expectStep(page, "board");
  await page.reload();
  await expectStep(page, "board");
  await page.goBack();
  await expectStep(page, "conversion");

  await page.getByRole("navigation").getByRole("link", { name: "Команда" }).click();
  await expect(page).toHaveURL(/\/team$/);
  await expect(tour(page)).toHaveCount(0);
});

test("настоящие предложения по нагрузке на время примера скрыты", async ({ page }) => {
  // Соседний тест ассистента уже принял это предложение: без возврата проверка была бы пустой.
  await makeDemoProposalPending();
  await loginAs(page, "nikita", "/team");
  const confirm = page.getByRole("button", { name: messages.Assistant.proposal.confirm });
  const proposals = page.getByRole("region", { name: messages.Team.proposals });
  await expect(proposals.locator(confirm)).toBeVisible();

  await page.goto("/team?tour=suggest");
  await expectStep(page, "suggest");
  await expect(proposals).toHaveCount(0);
  await expect(confirm).toHaveCount(0);

  await button(page, t.next).click();
  await expectStep(page, "confirm");
  await expect(proposals).toHaveCount(0);
  await expect(confirm).toHaveCount(1);
  await expect(tour(page).locator(confirm)).toBeVisible();

  await button(page, t.exit).click();
  await expect(tour(page)).toHaveCount(0);
  await expect(proposals.locator(confirm)).toBeVisible();
});

for (const name of ["alina", "denis"] as const) {
  test(`${name}: кнопки нет, адрес шага экскурсию не открывает`, async ({ page }) => {
    await loginAs(page, name, "/dashboard?tour=conversion");
    await expect(userMenu(page, name)).toBeVisible();
    await expect(page.getByRole("region", { name: messages.ProductMetrics.title })).toBeVisible();
    await page.waitForLoadState("networkidle");
    await expect(page.getByRole("button", { name: t.start })).toHaveCount(0);
    await expect(tour(page)).toHaveCount(0);
  });
}

const SCREENS = { desktop: { width: 1280, height: 720 }, phone: { width: 375, height: 667 } };

for (const theme of ["light", "dark"] satisfies Theme[]) {
  for (const [device, viewport] of Object.entries(SCREENS)) {
    test(`доступность шагов: ${theme}, ${device}`, async ({ page }) => {
      test.setTimeout(90_000);
      await page.setViewportSize(viewport);
      await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [
        THEME_STORAGE_KEY,
        theme,
      ] as const);
      await page.goto("/login");
      await loginAsAnySize(page);
      await start(page);
      for (const step of TOUR_STEPS) {
        await expectStep(page, step);
        await expectAccessible(page, step);
        await expect(tour(page)).toBeInViewport({ ratio: 1 });
        const forward = step === TOUR_STEPS.at(-1) ? t.finish : t.next;
        await expect(button(page, forward)).toBeInViewport({ ratio: 1 });
        // Кнопки закреплены внизу карточки: текст шага не должен оказаться под ними.
        const text = await tour(page).getByText(t.steps[step].text).boundingBox();
        const buttons = await button(page, forward).boundingBox();
        expect(text && buttons && text.y + text.height <= buttons.y, step).toBe(true);

        if (step !== TOUR_STEPS.at(-1)) await button(page, t.next).click();
      }
    });
  }
}

/** На телефоне меню пользователя в шапке нет, поэтому loginAs не подходит. */
async function loginAsAnySize(page: Page): Promise<void> {
  await submitLogin(page, demoUser("nikita").email, demoPassword());
  await expect(page.getByRole("button", { name: t.start })).toBeVisible();
}
