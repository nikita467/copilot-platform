import { expect, test } from "@playwright/test";

import { type Theme, THEME_STORAGE_KEY } from "@/lib/theme";
import messages from "@/messages/ru.json";

import { expectAccessible } from "./support/accessibility";
import { loginAs } from "./support/login";

const t = messages.Delivery;

test.use({ contextOptions: { reducedMotion: "reduce" } });

for (const theme of ["light", "dark"] satisfies Theme[]) {
  test(`темп команды виден наблюдателю и доступен, тема ${theme}`, async ({ page }) => {
    await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [
      THEME_STORAGE_KEY,
      theme,
    ] as const);
    await loginAs(page, "denis", "/dashboard");

    const section = page.getByRole("region", { name: t.title });
    // Шесть недель и строка заголовков.
    await expect(section.getByRole("table").getByRole("row")).toHaveCount(7);
    await expect(section.getByText(t.forecast.assumption)).toBeVisible();
    await expect(page.getByText(messages.Dashboard.conversion)).toBeVisible();

    for (const width of [1280, 375]) {
      await page.setViewportSize({ width, height: 800 });
      await expectAccessible(page, `/dashboard, ширина ${width}`);
      const extra = await page.evaluate(() => {
        const { scrollWidth, clientWidth } = document.documentElement;
        return scrollWidth - clientWidth;
      });
      expect(extra, `ширина ${width}`).toBe(0);
    }
  });
}
