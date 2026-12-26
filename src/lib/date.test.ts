import { describe, expect, it } from "vitest";

import { shiftIsoDate, toLocalIsoDate } from "@/lib/date";

describe("toLocalIsoDate", () => {
  it("форматирует местную дату как YYYY-MM-DD с ведущими нулями", () => {
    expect(toLocalIsoDate(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });
});

describe("shiftIsoDate", () => {
  it("сдвигает вперёд и назад, в том числе через границу месяца и года", () => {
    expect(shiftIsoDate("2026-12-04", 5)).toBe("2026-12-09");
    expect(shiftIsoDate("2026-12-04", -3)).toBe("2026-12-01");
    expect(shiftIsoDate("2026-12-30", 3)).toBe("2027-01-02");
    expect(shiftIsoDate("2026-03-01", -1)).toBe("2026-02-28");
  });
});
