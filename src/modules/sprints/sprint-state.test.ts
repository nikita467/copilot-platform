import { expect, it } from "vitest";

import { getSprintState } from "@/modules/sprints/sprint-state";

const dates = { startDate: "2026-12-21", endDate: "2027-01-03", closedAt: null };

it.each([
  ["2026-12-20", "planned"],
  ["2026-12-21", "active"],
  ["2027-01-03", "active"],
  ["2027-01-04", "overdue"],
])("%s — %s", (today, state) => {
  expect(getSprintState(dates, today)).toBe(state);
});

it("закрытый закрыт в любой день", () => {
  const closed = { ...dates, closedAt: new Date(2026, 11, 25) };
  for (const today of ["2026-12-20", "2026-12-26", "2027-02-01"]) {
    expect(getSprintState(closed, today)).toBe("closed");
  }
});
