import { describe, expect, it } from "vitest";

import { calculateRiceScore } from "@/modules/tasks/rice";

describe("calculateRiceScore", () => {
  it("считает охват × влияние × уверенность ÷ усилия", () => {
    expect(calculateRiceScore({ reach: 2000, impact: 2, confidence: 80, effort: 1 })).toBe(3200);
    expect(calculateRiceScore({ reach: 1600, impact: 2, confidence: 80, effort: 0.3 })).toBeCloseTo(
      8533.33,
      2,
    );
  });

  it("возвращает null, если не хватает хотя бы одного числа", () => {
    expect(calculateRiceScore({ reach: null, impact: 2, confidence: 80, effort: 1 })).toBeNull();
    expect(calculateRiceScore({ reach: 100, impact: 2, confidence: 80, effort: null })).toBeNull();
  });

  it("возвращает null при нулевых усилиях, а не бесконечность", () => {
    expect(calculateRiceScore({ reach: 100, impact: 2, confidence: 80, effort: 0 })).toBeNull();
  });
});
