import { expect, test } from "@playwright/test";

import { toLocalIsoDate } from "@/lib/date";
import { type Theme, THEME_STORAGE_KEY } from "@/lib/theme";
import messages from "@/messages/ru.json";
import { AI_SERVICE_IDS } from "@/seed/demo-ai-services";

import { removeAnomalyCases } from "./support/anomaly-cases";
import { expectAccessible } from "./support/accessibility";
import { readLatestMetricDay } from "./support/latest-metric-day";
import { loginAs } from "./support/login";

const t = messages.Delivery;
const pm = messages.ProductMetrics;
const anomaly = messages.MetricAnomaly;

test.use({ contextOptions: { reducedMotion: "reduce" } });

for (const theme of ["light", "dark"] satisfies Theme[]) {
  test(`метрики продуктов и темп команды видны наблюдателю и доступны, тема ${theme}`, async ({
    page,
  }) => {
    await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [
      THEME_STORAGE_KEY,
      theme,
    ] as const);
    await loginAs(page, "denis", "/dashboard");

    await expect(page.getByRole("region", { name: anomaly.title })).toBeVisible();
    const section = page.getByRole("region", { name: t.title });
    // Шесть недель и строка заголовков.
    await expect(section.getByRole("table").getByRole("row")).toHaveCount(7);
    await expect(section.getByText(t.forecast.assumption)).toBeVisible();

    // «Месяц» — самый длинный вариант: с метриками на человека.
    const metrics = page.getByRole("region", { name: pm.title });
    await metrics.getByRole("link", { name: pm.periods.month, exact: true }).press("Enter");
    await expect(page).toHaveURL("/dashboard?period=month");
    await expect(metrics.locator('[aria-current="true"]')).toHaveText(pm.periods.month);
    await expect(metrics.getByRole("heading", { name: pm.perPersonTitle })).toHaveCount(2);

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

test("каждый период показывает оба продукта; неверный период в адресе — «Неделя»", async ({
  page,
}) => {
  await loginAs(page, "denis", "/dashboard?period=decade");
  const metrics = page.getByRole("region", { name: pm.title });
  await expect(metrics.locator('[aria-current="true"]')).toHaveText(pm.periods.week);
  for (const name of Object.values(pm.periods)) {
    await metrics.getByRole("link", { name, exact: true }).click();
    await expect(metrics.locator('[aria-current="true"]')).toHaveText(name);
    // Демо-данные загрузились до полуночи, а сейчас уже новый день: данных за сегодня и правда нет.
    if (name === pm.periods.today && (await readLatestMetricDay()) < toLocalIsoDate(new Date())) {
      await expect(metrics.getByText(pm.noToday)).toBeVisible();
      continue;
    }
    for (const product of Object.values(pm.products)) {
      await expect(metrics.getByRole("heading", { name: product })).toBeVisible();
    }
  }
});

test("наблюдателя баннер об аномалии ведёт в каталог AI-сервисов, работает с клавиатуры", async ({
  page,
}) => {
  await loginAs(page, "denis", "/dashboard");
  const banner = page.getByRole("region", { name: anomaly.title });
  // Одна аномалия: конверсия платежей.
  await expect(banner.getByRole("listitem")).toHaveCount(1);
  await expect(banner.getByRole("listitem")).toContainText(anomaly.metrics.conversion);
  await banner.getByRole("link", { name: anomaly.open }).press("Enter");
  await expect(page).toHaveURL("/ai-services");
});

test("участник из баннера попадает в объяснение: шаг с потерей и гипотезы", async ({ page }) => {
  const service = messages.AiServices;
  await loginAs(page, "maria", "/dashboard");
  await page.getByRole("link", { name: anomaly.explain }).press("Enter");
  await expect(page).toHaveURL(`/ai-services/${AI_SERVICE_IDS.anomaly}`);
  await page.getByRole("button", { name: service.run }).press("Enter");
  // Карточку предложения здесь не ждём: соседний тест мог его уже подтвердить.
  await expect(
    page.getByRole("heading", { name: messages.AnomalyExplanation.hypotheses }),
  ).toBeVisible();
  await expect(page.getByText(messages.AnomalyExplanation.main.submitted)).toBeVisible();
  await expectAccessible(page, "объяснение аномалии");
});

test("из объяснения аномалии — разбор с готовыми цифрами, и баннер ведёт на него", async ({
  page,
}) => {
  const t = messages.AnomalyExplanation.case;
  const form = messages.Knowledge.form;
  await removeAnomalyCases();
  await loginAs(page, "maria", `/ai-services/${AI_SERVICE_IDS.anomaly}`);
  await page.getByRole("button", { name: messages.AiServices.run }).click();
  await page.getByRole("button", { name: t.create }).click();

  const dialog = page.getByRole("dialog", { name: t.sheetTitle });
  const problem = dialog.getByLabel(messages.Knowledge.case.fields.problem);
  await expect(problem).toHaveValue(new RegExp(t.hypotheses));
  await expectAccessible(page, "форма разбора аномалии");
  await dialog.getByRole("button", { name: form.createSubmit }).click();

  await expect(page).toHaveURL(/\/knowledge\/[0-9a-f-]{36}$/);
  const url = new URL(page.url()).pathname;
  const main = page.getByRole("main");
  await expect(main.getByText(`${messages.Knowledge.anomaly}:`)).toBeVisible();
  await expect(main.getByText(messages.Knowledge.case.empty)).toHaveCount(2);

  // Назад: вместо кнопки ссылка на готовый разбор.
  await page.goBack();
  await expect(page).toHaveURL(`/ai-services/${AI_SERVICE_IDS.anomaly}`);
  await expect(page.getByRole("button", { name: t.create })).toHaveCount(0);

  await page.goto("/dashboard");
  const banner = page.getByRole("region", { name: anomaly.title });
  await banner.getByRole("link", { name: anomaly.openCase }).click();
  await expect(page).toHaveURL(url);
});
