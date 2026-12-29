import { expect, it } from "vitest";

import { METRIC_PERIODS } from "@/modules/metrics/period";

import { buildDashboardHref, parsePeriod } from "./query";

it("период из адреса; неверный или повторённый — «Неделя»", () => {
  expect(parsePeriod({ period: "year" })).toBe("year");
  for (const period of [undefined, "", "Year", "decade", ["month", "year"]]) {
    expect(parsePeriod({ period })).toBe("week");
  }
});

it("адрес каждого периода читается обратно", () => {
  expect(buildDashboardHref("week")).toBe("/dashboard");
  for (const period of METRIC_PERIODS) {
    const url = new URL(buildDashboardHref(period), "http://localhost");
    expect(parsePeriod(Object.fromEntries(url.searchParams))).toBe(period);
  }
});
