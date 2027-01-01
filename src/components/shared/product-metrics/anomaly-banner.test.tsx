// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";

import messages from "@/messages/ru.json";
import type { MetricCheck } from "@/modules/metrics/types";

import { AnomalyBanner } from "./anomaly-banner";

const t = messages.MetricAnomaly;

afterEach(cleanup);

const drop: MetricCheck & { caseId: string | null } = {
  product: "payments",
  key: "conversion",
  day: "2026-12-28",
  value: 51,
  usual: 61.8,
  change: -10.8,
  isAnomaly: true,
  caseId: null,
};

it("говорит что, насколько, от какого уровня и когда; кнопка ведёт по адресу", () => {
  const failed = { ...drop, key: "failed" as const, value: 4.9, usual: 4, change: 0.9 };
  render(<AnomalyBanner anomalies={[drop, failed]} href="/ai-services/1" linkText={t.explain} />);
  expect(screen.getByRole("region", { name: t.title })).toBeTruthy();
  expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
    "Платежи, конверсия: 51% вместо обычных 61,8% (−10,8 п.п.), 28 дек.",
    "Платежи, доля отказов: 4,9% вместо обычных 4% (+0,9 п.п.), 28 дек.",
  ]);
  expect(screen.getByText(/цифры выдуманы/)).toBeTruthy();
  expect(screen.getByRole("link", { name: t.explain }).getAttribute("href")).toBe("/ai-services/1");
});

it("разбор уже есть — у этой аномалии ссылка на него с названием метрики", () => {
  const failed = { ...drop, key: "failed" as const, caseId: "e1" };
  render(<AnomalyBanner anomalies={[drop, failed]} href="/x" linkText={t.open} />);
  const links = screen.getAllByRole("link", { name: /Открыть разбор/ });
  expect(links.map((link) => link.getAttribute("href"))).toEqual(["/knowledge/e1"]);
  expect(links[0].textContent).toBe("Открыть разбор: Платежи, доля отказов, 28 дек.");
});

it("аномалий нет — нет и баннера", () => {
  const { container } = render(<AnomalyBanner anomalies={[]} href="/x" linkText={t.open} />);
  expect(container.innerHTML).toBe("");
});
