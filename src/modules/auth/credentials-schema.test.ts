import { describe, expect, it } from "vitest";

import { credentialsSchema, MAX_PASSWORD_LENGTH } from "@/modules/auth/credentials-schema";

describe("credentialsSchema: форма входа", () => {
  it("убирает пробелы вокруг почты и приводит её к нижнему регистру, пароль не трогает", () => {
    expect(
      credentialsSchema.parse({ email: "  Nikita@Kvarta.Example ", password: " Пароль " }),
    ).toEqual({ email: "nikita@kvarta.example", password: " Пароль " });
  });

  it("отклоняет не почту, пустой пароль и слишком длинный пароль", () => {
    const bad = [
      { email: "не почта", password: "x" },
      { email: "a@b.example", password: "" },
      { email: "a@b.example", password: "x".repeat(MAX_PASSWORD_LENGTH + 1) },
      { email: "a@b.example" },
      { email: 42, password: "x" },
    ];
    for (const input of bad) {
      expect(credentialsSchema.safeParse(input).success).toBe(false);
    }
  });
});
