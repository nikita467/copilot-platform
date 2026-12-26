import { describe, expect, it } from "vitest";

import {
  getBusyHours,
  getLoadLevel,
  getLoadPercent,
  getRemainingHours,
  isOverloaded,
} from "@/modules/team/load";

describe("getBusyHours", () => {
  it("складывает оценки незакрытых задач", () => {
    expect(
      getBusyHours([
        { status: "todo", estimateHours: 12 },
        { status: "in_progress", estimateHours: 14 },
        { status: "review", estimateHours: 12 },
      ]),
    ).toBe(38);
  });

  it("не считает готовые и удалённые задачи", () => {
    expect(
      getBusyHours([
        { status: "in_progress", estimateHours: 12 },
        { status: "done", estimateHours: 6 },
        { status: "todo", estimateHours: 5, deletedAt: new Date("2026-12-01") },
      ]),
    ).toBe(12);
  });

  it("задачу без оценки считает как 0, пустой список — 0", () => {
    expect(getBusyHours([{ status: "todo", estimateHours: null }])).toBe(0);
    expect(getBusyHours([])).toBe(0);
  });

  it("только готовые задачи — нулевая нагрузка", () => {
    expect(getBusyHours([{ status: "done", estimateHours: 40 }])).toBe(0);
  });

  it("дробные часы складывает без хвоста", () => {
    expect(
      getBusyHours([
        { status: "todo", estimateHours: 0.1 },
        { status: "todo", estimateHours: 0.2 },
      ]),
    ).toBe(0.3);
  });
});

describe("getLoadPercent", () => {
  it("считает процент от мощности и округляет", () => {
    expect(getLoadPercent(38, 30)).toBe(127);
    expect(getLoadPercent(15, 30)).toBe(50);
    expect(getLoadPercent(0, 30)).toBe(0);
  });

  it("при нулевой мощности возвращает null", () => {
    expect(getLoadPercent(10, 0)).toBeNull();
  });
});

describe("getLoadLevel", () => {
  it.each([
    [0, 30, "normal"],
    [23.9, 30, "normal"],
    [24, 30, "attention"],
    [30, 30, "attention"],
    [30.1, 30, "overload"],
    [38, 30, "overload"],
    // 80% от 4 ч — это 3,2 ч: дробная граница.
    [3.1, 4, "normal"],
    [3.2, 4, "attention"],
  ])("%s ч из %s — %s", (busyHours, capacityHours, level) => {
    expect(getLoadLevel({ busyHours, capacityHours })).toBe(level);
  });

  it("при нулевой норме уровня нет и перегруза нет", () => {
    expect(getLoadLevel({ busyHours: 5, capacityHours: 0 })).toBeNull();
    expect(isOverloaded({ busyHours: 5, capacityHours: 0 })).toBe(false);
  });

  it("перегруз не теряется, даже если процент округлился до 100", () => {
    expect(getLoadPercent(30.1, 30)).toBe(100);
    expect(isOverloaded({ busyHours: 30.1, capacityHours: 30 })).toBe(true);
    expect(isOverloaded({ busyHours: 30, capacityHours: 30 })).toBe(false);
  });
});

describe("getRemainingHours", () => {
  it("сколько свободно; при перегрузе — 0", () => {
    expect(getRemainingHours({ busyHours: 12, capacityHours: 30 })).toBe(18);
    expect(getRemainingHours({ busyHours: 29.9, capacityHours: 30 })).toBe(0.1);
    expect(getRemainingHours({ busyHours: 38, capacityHours: 30 })).toBe(0);
  });
});
