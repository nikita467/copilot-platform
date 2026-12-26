import { describe, expect, it } from "vitest";

import { NAME_MAX_LENGTH, nameSchema, themeSchema } from "./profile-schema";

const error = (value: unknown) => nameSchema.safeParse(value).error?.issues[0].message;

describe("nameSchema", () => {
  it("убирает лишние пробелы и склеивает «й» из двух символов", () => {
    expect(nameSchema.parse("  Алексей \t Петров ")).toBe("Алексей Петров");
    expect(nameSchema.parse("Алексе\u0438\u0306")).toBe("Алексей");
  });

  it("принимает дефис, апостроф, латиницу и предельную длину", () => {
    for (const name of ["Анна-Мария", "O'Neil", "Ли", "я".repeat(NAME_MAX_LENGTH)]) {
      expect(nameSchema.parse(name)).toBe(name);
    }
  });

  it("объясняет, что не так", () => {
    expect(error("")).toBe("required");
    expect(error("   ")).toBe("required");
    expect(error("я".repeat(NAME_MAX_LENGTH + 1))).toBe("tooLong");
    expect(error("123")).toBe("invalid");
    // Невидимый пробел: на экране имя выглядело бы как обычная «Алина».
    expect(error("Али\u200Bна")).toBe("invalid");
    expect(nameSchema.safeParse(null).success).toBe(false);
  });
});

it("themeSchema знает только две темы", () => {
  expect(themeSchema.parse("light")).toBe("light");
  expect(themeSchema.safeParse("blue").success).toBe(false);
});
