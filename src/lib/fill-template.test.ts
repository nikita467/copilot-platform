import { describe, expect, it } from "vitest";

import { fillTemplate } from "@/lib/fill-template";

describe("fillTemplate", () => {
  it("подставляет значения, неизвестные метки не трогает", () => {
    expect(fillTemplate("{name}: {count} из {total}", { name: "Анна", count: 2 })).toBe(
      "Анна: 2 из {total}",
    );
  });

  it("спецсимволы и метки внутри значения остаются текстом", () => {
    expect(fillTemplate("«{title}», {date}", { title: "$& {date}", date: "8 дек." })).toBe(
      "«$& {date}», 8 дек.",
    );
  });
});
