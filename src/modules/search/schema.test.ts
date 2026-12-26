import { describe, expect, it } from "vitest";

import { MAX_SEARCH_QUERY_LENGTH, parseSearchQuery } from "@/modules/search/schema";

describe("parseSearchQuery: пустой запрос", () => {
  it("нет q, пустая строка или одни пробелы — «ничего не искать»", () => {
    expect(parseSearchQuery({})).toEqual({ q: "" });
    expect(parseSearchQuery({ q: "" })).toEqual({ q: "" });
    expect(parseSearchQuery({ q: "   \t " })).toEqual({ q: "" });
  });

  it("повтор параметра или не строка — тоже «ничего не искать», без падения", () => {
    expect(parseSearchQuery({ q: ["а", "б"] })).toEqual({ q: "" });
    expect(parseSearchQuery({ q: 42 })).toEqual({ q: "" });
  });
});

describe("parseSearchQuery: обычный запрос", () => {
  it("обрезает пробелы по краям, внутри оставляет", () => {
    expect(parseSearchQuery({ q: "  экран оплаты " })).toEqual({ q: "экран оплаты" });
  });

  it("спецсимволы проходят как есть — их экранирует шаблон поиска", () => {
    expect(parseSearchQuery({ q: "%_\\'" })).toEqual({ q: "%_\\'" });
  });

  it("ровно 100 символов — можно, больше — ошибка", () => {
    const longest = "я".repeat(MAX_SEARCH_QUERY_LENGTH);
    expect(parseSearchQuery({ q: longest })).toEqual({ q: longest });
    expect(parseSearchQuery({ q: `${longest}я` })).toBeNull();
  });

  it("длина считается после обрезки пробелов", () => {
    expect(parseSearchQuery({ q: ` ${"я".repeat(MAX_SEARCH_QUERY_LENGTH)} ` })).not.toBeNull();
  });
});
