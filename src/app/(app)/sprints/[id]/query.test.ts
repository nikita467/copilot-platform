import { describe, expect, it } from "vitest";

import { buildSprintHref, parseSprintQuery } from "./query";

describe("адрес страницы спринта", () => {
  it("читает вкладку и день, неверное заменяет", () => {
    expect(parseSprintQuery({ view: "days", day: "2026-12-29" })).toEqual({
      view: "days",
      day: "2026-12-29",
    });
    expect(parseSprintQuery({})).toEqual({ view: "tasks", day: null });
    for (const day of ["2026-02-30", "завтра", ["2026-12-29", "2026-12-30"]]) {
      expect(parseSprintQuery({ view: "days", day })).toEqual({ view: "days", day: null });
    }
    expect(parseSprintQuery({ view: "burndown" }).view).toBe("burndown");
    expect(parseSprintQuery({ view: "chart" }).view).toBe("tasks");
  });

  it("собирает адрес без лишних параметров", () => {
    expect(buildSprintHref("s1", { view: "tasks", day: "2026-12-29" })).toBe("/sprints/s1");
    expect(buildSprintHref("s1", { view: "days", day: null })).toBe("/sprints/s1?view=days");
    expect(buildSprintHref("s1", { view: "days", day: "2026-12-29" })).toBe(
      "/sprints/s1?view=days&day=2026-12-29",
    );
    expect(buildSprintHref("s1", { view: "burndown", day: "2026-12-29" })).toBe(
      "/sprints/s1?view=burndown",
    );
  });
});
