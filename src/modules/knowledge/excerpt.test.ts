import { expect, it } from "vitest";

import { CASE_EXCERPT_MAX_LENGTH, toCaseExcerpt, toExcerpt } from "@/modules/knowledge/excerpt";

it("короткий текст не меняется, длинный обрезается многоточием, эмодзи остаются целыми", () => {
  expect(toExcerpt("Раз\nДва", 7)).toBe("Раз\nДва");
  expect(toExcerpt("Раз два", 4)).toBe("Раз…");
  expect(toExcerpt("🙂🙂🙂", 2)).toBe("🙂🙂…");
});

it("поля разбора — по одной строке, незаполненное остаётся null", () => {
  const long = "я".repeat(CASE_EXCERPT_MAX_LENGTH + 1);
  expect(
    toCaseExcerpt({ type: "case", problem: "Раз\n\n— два\t три", actions: long, result: null }),
  ).toEqual({
    problem: "Раз — два три",
    actions: `${"я".repeat(CASE_EXCERPT_MAX_LENGTH)}…`,
    result: null,
  });
});

it("у записи с обычным текстом выдержки нет", () => {
  expect(toCaseExcerpt({ type: "decision", body: "Текст" })).toBeNull();
});
