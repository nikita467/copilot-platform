// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";

import { StatCard } from "./stat-card";

afterEach(cleanup);

/** Видимый текст изменения: он скрыт от скринридера, вместо него читается полная фраза. */
const visible = (text: string) => screen.getByText(text, { ignore: ".sr-only" });

it("падение в процентных пунктах: число, красный цвет, стрелка и текст для скринридера", () => {
  render(<StatCard label="Конверсия" value={51} unit="percent" change={-11} note="К прошлой" />);
  expect(screen.getByText("51%")).toBeTruthy();
  const line = visible("−11 п.п.").closest("p");
  expect(line?.className).toContain("text-destructive");
  expect(line?.querySelector("svg.lucide-arrow-down")).toBeTruthy();
  expect(
    screen.getByText("Падение на 11 процентных пунктов по сравнению с прошлым периодом"),
  ).toBeTruthy();
  expect(screen.getByText("К прошлой")).toBeTruthy();
});

it.each([
  [1, "1 процентный пункт"],
  [2, "2 процентных пункта"],
  [5.5, "5,5 процентного пункта"],
])("форма слова для %s", (change, text) => {
  render(<StatCard label="Конверсия" value={51} unit="percent" change={change} />);
  expect(screen.getByText(new RegExp(`Рост на ${text} `))).toBeTruthy();
});

it("без единиц всё как раньше: число и изменение в процентах", () => {
  render(<StatCard label="Задачи" value={1200} change={12} />);
  expect(screen.getByText(/^1\s200$/)).toBeTruthy();
  expect(visible("+12 %").closest("p")?.className).toContain("text-success");
});

it("сравнить не с чем — строки изменения нет", () => {
  render(<StatCard label="Конверсия" value={51} unit="percent" />);
  expect(screen.queryByText(/п\.п\./)).toBeNull();
});

it("падение в процентах — с настоящим минусом, а не дефисом", () => {
  render(<StatCard label="Операции" value={100} change={-5.1} />);
  expect(visible("−5,1 %").closest("p")?.className).toContain("text-destructive");
});

it.each([
  ["percent", -0.9, "−0,9 п.п.", "text-muted-foreground"],
  ["percent", -1, "−1 п.п.", "text-destructive"],
  ["number", 1.9, "+1,9 %", "text-muted-foreground"],
  ["number", 2, "+2 %", "text-success"],
] as const)("заметность, %s %s: цвет %s — %s", (unit, change, text, color) => {
  render(<StatCard label="Метрика" value={51} unit={unit} change={change} />);
  const line = visible(text).closest("p");
  expect(line?.className).toContain(color);
  // Стрелка остаётся: изменение есть, просто оно небольшое.
  expect(line?.querySelector("svg.lucide-minus")).toBeNull();
});
