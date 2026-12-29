import { describe, expect, it } from "vitest";

import { describeChange } from "@/components/shared/stat-card/describe-change";

describe("describeChange", () => {
  it("рост по умолчанию считает хорошим, падение — плохим", () => {
    expect(describeChange(12)).toEqual({ direction: "up", tone: "good" });
    expect(describeChange(-5)).toEqual({ direction: "down", tone: "bad" });
  });

  it("при goodDirection: down рост плохой, падение хорошее", () => {
    expect(describeChange(3, "down")).toEqual({ direction: "up", tone: "bad" });
    expect(describeChange(-3, "down")).toEqual({ direction: "down", tone: "good" });
  });

  it("при goodDirection: none изменение без оценки", () => {
    expect(describeChange(3, "none")).toEqual({ direction: "up", tone: "neutral" });
  });

  it("ноль — без изменений и без оценки", () => {
    expect(describeChange(0)).toEqual({ direction: "flat", tone: "neutral" });
    expect(describeChange(0, "down")).toEqual({ direction: "flat", tone: "neutral" });
  });
});
