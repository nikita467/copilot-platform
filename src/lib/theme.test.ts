import { describe, expect, it } from "vitest";

import { DEFAULT_THEME, parseTheme, toggleTheme } from "@/lib/theme";

describe("parseTheme", () => {
  it("по умолчанию выбирает тёмную тему", () => {
    expect(DEFAULT_THEME).toBe("dark");
    expect(parseTheme(null)).toBe("dark");
    expect(parseTheme(undefined)).toBe("dark");
  });

  it("принимает сохранённые значения", () => {
    expect(parseTheme("light")).toBe("light");
    expect(parseTheme("dark")).toBe("dark");
  });

  it("на мусор в хранилище отвечает темой по умолчанию", () => {
    expect(parseTheme("blue")).toBe("dark");
    expect(parseTheme("")).toBe("dark");
  });
});

describe("toggleTheme", () => {
  it("переключает тему туда и обратно", () => {
    expect(toggleTheme("dark")).toBe("light");
    expect(toggleTheme(toggleTheme("dark"))).toBe("dark");
  });
});
