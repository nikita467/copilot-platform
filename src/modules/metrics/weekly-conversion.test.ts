import { describe, expect, it } from "vitest";

import { shiftIsoDate } from "@/lib/date";
import type { DailyConversion } from "@/modules/metrics/types";
import { toWeeklyConversion } from "@/modules/metrics/weekly-conversion";

const MONDAY = "2026-12-07";

const week = (start: string, opened: number, succeeded: number): DailyConversion[] =>
  Array.from({ length: 7 }, (_, index) => ({ day: shiftIsoDate(start, index), opened, succeeded }));

describe("конверсия по неделям", () => {
  it("новые недели сверху, даже если дни пришли вперемешку", () => {
    const days = [...week("2026-11-30", 100, 62), ...week(MONDAY, 100, 51)];
    expect(toWeeklyConversion(days)).toEqual([
      { weekStart: MONDAY, value: 51 },
      { weekStart: "2026-11-30", value: 62 },
    ]);
  });

  it("считается из сумм, а не как среднее дневных процентов", () => {
    const [first, ...rest] = week(MONDAY, 100, 50);
    const days = [{ ...first, opened: 1400, succeeded: 1400 }, ...rest];
    // (1400 + 6 × 50) ÷ (1400 + 6 × 100) = 85%, а среднее из процентов было бы 57%.
    expect(toWeeklyConversion(days)).toEqual([{ weekStart: MONDAY, value: 85 }]);
  });

  it("округляет до сотых", () => {
    expect(toWeeklyConversion(week(MONDAY, 3, 1))[0].value).toBe(33.33);
  });

  it("неполная неделя и неделя без открытий не входят", () => {
    expect(toWeeklyConversion(week(MONDAY, 100, 51).slice(1))).toEqual([]);
    expect(toWeeklyConversion(week(MONDAY, 0, 0))).toEqual([]);
    expect(toWeeklyConversion([])).toEqual([]);
  });
});
