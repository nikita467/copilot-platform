import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

import messages from "@/messages/ru.json";

/** WCAG 2.2, уровни A и AA — норма проекта. */
const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

/**
 * Ждёт, пока закончатся плавные появления и смены цвета: на полупрозрачном контраст ниже
 * настоящего. Бесконечные анимации, например скелетон, не ждём.
 */
async function waitForTransitions(page: Page): Promise<void> {
  const countRunning = () =>
    page.evaluate(
      () =>
        document
          .getAnimations()
          .filter(
            ({ playState, effect }) =>
              playState === "running" && effect?.getComputedTiming().endTime !== Infinity,
          ).length,
    );
  await expect.poll(countRunning, { message: "анимации закончились" }).toBe(0);
}

/** Проверяет открытый экран. Мягко: в отчёт попадут замечания со всех экранов, а не с первого. */
export async function expectAccessible(page: Page, screen: string): Promise<void> {
  await expect(page.getByText(messages.Skeleton.loading)).toHaveCount(0);
  // При переходе Next.js меняет заголовок вкладки, и на долю секунды его нет.
  await expect(page).toHaveTitle(/\S/);
  await waitForTransitions(page);
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  const found = violations.flatMap(({ id, help, nodes }) =>
    nodes.map((node) => `${id}: ${help} → ${node.target.join(" ")} | ${node.failureSummary}`),
  );
  expect.soft(found, screen).toEqual([]);
}
