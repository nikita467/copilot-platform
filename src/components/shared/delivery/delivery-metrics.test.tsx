// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import messages from "@/messages/ru.json";
import type { DeliveryMetrics as Metrics, Forecast } from "@/modules/delivery/types";

import { DeliveryMetrics } from "./delivery-metrics";
import { describeForecast } from "./describe-delivery";

afterEach(cleanup);

const t = messages.Delivery;
/** Intl ставит неразрывные пробелы — для сравнения меняем их на обычные. */
const plain = (text: string | null) => (text ?? "").replace(/\s/g, " ");

const range = (fields: Partial<Extract<Forecast, { kind: "range" }>> = {}): Forecast => ({
  kind: "range",
  from: 4,
  to: 5,
  remainingHours: 106,
  unestimated: 0,
  ...fields,
});

const METRICS: Metrics = {
  weeks: [
    { weekStart: "2026-12-14", tasks: 2, hours: 34, unestimated: 0 },
    { weekStart: "2026-12-21", tasks: 0, hours: 0, unestimated: 0 },
  ],
  averageHours: 17,
  cycleTime: { medianDays: 4.5, count: 12 },
  forecast: range(),
};

it("velocity — таблица с числами текстом: полосы скринридер не читает", () => {
  render(<DeliveryMetrics metrics={METRICS} />);
  const table = screen.getByRole("table", { name: t.velocity.caption });
  const rows = within(table).getAllByRole("row").slice(1);
  expect(rows.map((row) => plain(row.textContent))).toEqual([
    "14 дек. – 20 дек.34 ч2",
    "21 дек. – 27 дек.0 ч0",
  ]);
  expect(table.querySelectorAll("[aria-hidden]")).toHaveLength(2);
});

it("cycle time и прогноз: значение, на чём основано и при каком условии", () => {
  render(<DeliveryMetrics metrics={METRICS} />);
  const text = plain(screen.getByRole("region", { name: t.title }).textContent);
  expect(text).toContain("4,5 дня");
  expect(text).toContain("Посчитано по 12 задачам");
  expect(text).toContain("4–5 недель");
  expect(text).toContain(t.forecast.assumption);
});

it("нет ни одной полной недели — подсказка вместо нулей", () => {
  render(
    <DeliveryMetrics
      metrics={{
        weeks: [],
        averageHours: null,
        cycleTime: null,
        forecast: { kind: "not_enough_history" },
      }}
    />,
  );
  expect(screen.getByRole("heading", { name: t.emptyTitle })).toBeTruthy();
  expect(screen.queryByRole("table")).toBeNull();
});

describe("текст прогноза", () => {
  it("одно число, если границы совпали; «от», если верхней нет", () => {
    expect(describeForecast(range({ from: 3, to: 3 })).value).toBe("3 недели");
    expect(describeForecast(range({ from: 1, to: null })).value).toBe("от 1 недели");
    expect(describeForecast(range({ from: 4, to: null })).value).toBe("от 4 недель");
  });

  it("говорит о задачах без оценки", () => {
    expect(describeForecast(range({ unestimated: 2 })).notes.join(" ")).toContain("2 задачи");
  });

  it("прогноза нет — «Мало данных» и причина", () => {
    for (const kind of ["not_enough_history", "no_pace", "no_estimates", "nothing_left"] as const) {
      expect(describeForecast({ kind })).toEqual({
        value: t.noValue,
        notes: [t.forecast.reasons[kind]],
      });
    }
  });
});
