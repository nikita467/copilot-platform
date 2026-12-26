import { describe, expect, it } from "vitest";

import { getInitials } from "@/components/shared/user-avatar/get-initials";

describe("getInitials", () => {
  it("берёт первые буквы имени и фамилии", () => {
    expect(getInitials("Никита Кузнецов")).toBe("НК");
  });

  it("для одного слова возвращает одну букву", () => {
    expect(getInitials("Никита")).toBe("Н");
  });

  it("не учитывает третье слово, лишние пробелы и регистр", () => {
    expect(getInitials("  анна   мария  смирнова ")).toBe("АМ");
  });

  it("для пустой строки возвращает пустую строку", () => {
    expect(getInitials("   ")).toBe("");
  });
});
