import { describe, expect, it } from "vitest";

import { toContainsPattern } from "@/modules/search/like-pattern";

describe("toContainsPattern: спецсимволы ищутся буквально", () => {
  it("обычный текст — «содержит»", () => {
    expect(toContainsPattern("оплата")).toBe("%оплата%");
  });

  it("экранирует % и _ — иначе «%» нашёл бы всё подряд", () => {
    expect(toContainsPattern("%")).toBe("%\\%%");
    expect(toContainsPattern("_")).toBe("%\\_%");
    expect(toContainsPattern("100%")).toBe("%100\\%%");
    expect(toContainsPattern("a_b")).toBe("%a\\_b%");
  });

  it("экранирует обратную косую черту первой, чтобы не испортить остальные", () => {
    expect(toContainsPattern("\\")).toBe("%\\\\%");
    expect(toContainsPattern("\\%")).toBe("%\\\\\\%%");
  });

  it("кавычки и попытка SQL-инъекции остаются обычным текстом (в базу всё равно идёт параметром)", () => {
    expect(toContainsPattern("'; drop table tasks; --")).toBe("%'; drop table tasks; --%");
    expect(toContainsPattern('"кавычки"')).toBe('%"кавычки"%');
  });
});
