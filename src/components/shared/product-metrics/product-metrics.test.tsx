// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";

import messages from "@/messages/ru.json";
import type { ProductMetrics as Product, ProductMetricsReport } from "@/modules/metrics/types";

import { PeriodSwitcher } from "./period-switcher";
import { ProductMetrics } from "./product-metrics";

const t = messages.ProductMetrics;

afterEach(cleanup);

const payments = (patch: Partial<Product> = {}): Product => ({
  product: "payments",
  days: 7,
  metrics: [
    { key: "conversion", value: 51, change: -9.6 },
    { key: "failed", value: 5.3, change: 1.2 },
    { key: "refunded", value: 1.3, change: 0.4 },
    { key: "amount", value: 81_400_000, change: 3 },
    { key: "averageAmount", value: 1850.4, change: -2 },
  ],
  perPerson: null,
  ...patch,
});

const report = (patch: Partial<ProductMetricsReport> = {}): ProductMetricsReport => ({
  period: "week",
  range: { from: "2026-12-22", to: "2026-12-28" },
  totalDays: 7,
  previous: { from: "2026-12-15", to: "2026-12-21" },
  months: null,
  products: [payments()],
  ...patch,
});

/** Значение метрики: ячейка сразу после её подписи. */
const valueOf = (label: string) => screen.getByText(label).nextElementSibling as HTMLElement;
const lineClass = (label: string) => valueOf(label).querySelector("p")?.className;

it("показывает числа, изменения и за какие дни данные", () => {
  render(<ProductMetrics report={report()} />);
  expect(screen.getByRole("heading", { name: t.products.payments })).toBeTruthy();
  expect(valueOf(t.metrics.conversion).textContent).toContain("51%");
  expect(valueOf(t.metrics.conversion).textContent).toContain("−9,6 п.п.");
  expect(valueOf(t.metrics.amount).textContent).toMatch(/^81,4\sмлн\s₽/);
  expect(valueOf(t.metrics.averageAmount).textContent).toMatch(/^1\s850\s₽/);
  expect(screen.getByText(/22.28 дек\. 2026 г\., изменение — к 15.21 дек\. 2026/)).toBeTruthy();
  expect(screen.getByText(t.perPersonHint)).toBeTruthy();
});

it("рост отказов — плохо; небольшое изменение и средняя сумма — без оценки", () => {
  render(<ProductMetrics report={report()} />);
  expect(lineClass(t.metrics.failed)).toContain("text-destructive");
  expect(lineClass(t.metrics.refunded)).toContain("text-muted-foreground");
  expect(lineClass(t.metrics.amount)).toContain("text-success");
  expect(lineClass(t.metrics.averageAmount)).toContain("text-muted-foreground");
});

it("месяц: отдельно метрики на человека и за какой месяц они", () => {
  const perPerson: Product["perPerson"] = [
    { key: "openingsPerPerson", value: 8.24, change: 5 },
    { key: "operationsPerPerson", value: null, change: null },
  ];
  render(
    <ProductMetrics
      report={report({
        period: "month",
        months: { from: "2026-11-01", to: "2026-11-30" },
        products: [payments({ perPerson })],
      })}
    />,
  );
  expect(screen.getByText(/ноябрь 2026/)).toBeTruthy();
  expect(valueOf(t.metrics.openingsPerPerson).textContent).toContain("8,2");
  expect(valueOf(t.metrics.operationsPerPerson).textContent).toBe("—");
  expect(screen.queryByText(t.perPersonHint)).toBeNull();
});

it("не хватает дней — говорит об этом", () => {
  render(<ProductMetrics report={report({ products: [payments({ days: 5 })] })} />);
  expect(screen.getByText("Данные есть за 5 из 7 дней, поэтому сравнения нет.")).toBeTruthy();
});

it("сегодня: день не закончился; данных нет — так и пишет", () => {
  const today = {
    period: "today",
    range: { from: "2026-12-29", to: "2026-12-29" },
    totalDays: 1,
    previous: null,
  } as const;
  const { rerender } = render(
    <ProductMetrics report={report({ ...today, products: [payments({ days: 1 })] })} />,
  );
  expect(screen.getByText(/день ещё не закончился/)).toBeTruthy();

  const empty = [payments({ days: 0, metrics: [] })];
  rerender(<ProductMetrics report={report({ ...today, products: empty })} />);
  expect(screen.getByText(t.noToday)).toBeTruthy();
  rerender(<ProductMetrics report={report({ products: empty })} />);
  expect(screen.getByText(t.noPeriod)).toBeTruthy();
});

it("переключатель: шесть ссылок, выбранная помечена", () => {
  render(<PeriodSwitcher current="month" hrefFor={(period) => `/x?period=${period}`} />);
  const nav = within(screen.getByRole("navigation", { name: t.periodLabel }));
  expect(nav.getAllByRole("link").map((link) => link.textContent)).toEqual(
    Object.values(t.periods),
  );
  // Период — столько-то дней подряд, а не календарная неделя или месяц.
  expect(t.periods).toMatchObject({
    week: "Неделя (7 дней)",
    month: "Месяц (30 дней)",
    quarter: "Квартал (90 дней)",
    year: "Год (365 дней)",
  });
  expect(nav.getByRole("link", { current: true }).getAttribute("href")).toBe("/x?period=month");
});
