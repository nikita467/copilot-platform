import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { contrastRatio, mixHex } from "@/lib/contrast";

const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");

/** Достаёт CSS-переменные из блока вида `:root { ... }` или `.dark { ... }`. */
function readTokens(selector: string): Record<string, string> {
  const start = css.indexOf(`\n${selector} {`);
  if (start === -1) throw new Error(`Блок ${selector} не найден в globals.css`);
  const body = css.slice(start, css.indexOf("}", start));
  const tokens: Record<string, string> = {};
  for (const [, name, value] of body.matchAll(/--([\w-]+):\s*([^;]+);/g)) {
    tokens[name] = value.trim();
  }
  return tokens;
}

// Пары «текст / фон», которые должны читаться: не ниже 4.5:1.
const PAIRS: Array<[text: string, background: string]> = [
  ["foreground", "background"],
  ["foreground", "card"],
  ["heading", "background"],
  ["heading", "card"],
  ["muted-foreground", "background"],
  ["muted-foreground", "card"],
  ["primary-foreground", "primary"],
  ["secondary-foreground", "secondary"],
  ["destructive", "background"],
  ["destructive", "card"],
  ["warning", "background"],
  ["warning", "card"],
  ["warning-foreground", "warning"],
  ["sidebar-foreground", "sidebar"],
  ["sidebar-accent-foreground", "sidebar-accent"],
  ["foreground", "muted"],
  // Выделенная строка списка, например в поиске.
  ["accent-foreground", "accent"],
  ["success", "background"],
  ["success", "card"],
  ["info", "background"],
  ["info", "card"],
  ["review", "background"],
  ["review", "card"],
  // Столбцы графика остатка часов.
  ["ring", "card"],
  // Полосы нагрузки на серой дорожке.
  ["success", "muted"],
  ["warning", "muted"],
  ["destructive", "muted"],
  // Каркас: логотип и его значок, текст меню на фоне активного пункта.
  ["heading", "sidebar"],
  ["sidebar-primary-foreground", "sidebar-primary"],
  ["sidebar-foreground", "sidebar-accent"],
  // Нарочно не здесь: muted-foreground на muted, accent и sidebar в светлой теме — 4.34:1.
  // Эти пары запрещены, см. docs/accessibility.md.
];

// Цвета бейджей статусов: текст этого цвета на подложке того же цвета с прозрачностью 10%.
const TINTED = ["success", "info", "review", "destructive", "warning"];
const TINT_ALPHA = 0.1;

// Кольцо фокуса — не текст, для него по WCAG достаточно 3:1.
const RING_PAIRS: Array<[ring: string, background: string]> = [
  ["ring", "background"],
  ["ring", "card"],
  ["sidebar-ring", "sidebar"],
  ["destructive", "background"],
];

describe("contrastRatio", () => {
  it("даёт 21:1 для чёрного на белом и 1:1 для одинаковых цветов", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrastRatio("#2dd4bf", "#2dd4bf")).toBe(1);
  });
});

describe("mixHex", () => {
  it("при прозрачности 0 и 1 возвращает исходные цвета, при 0.5 — середину", () => {
    expect(mixHex("#ff0000", "#0000ff", 1)).toBe("#ff0000");
    expect(mixHex("#ff0000", "#0000ff", 0)).toBe("#0000ff");
    expect(mixHex("#000000", "#ffffff", 0.5)).toBe("#808080");
  });
});

describe.each([
  ["светлая", ":root"],
  ["тёмная", ".dark"],
])("контраст токенов: %s тема", (_name, selector) => {
  const tokens = readTokens(selector);

  it.each(PAIRS)("%s на %s не ниже 4.5:1", (text, background) => {
    expect(contrastRatio(tokens[text], tokens[background])).toBeGreaterThanOrEqual(4.5);
  });

  it.each(TINTED.flatMap((color) => [[color, "background"] as const, [color, "card"] as const]))(
    "%s на подложке своего цвета поверх %s не ниже 4.5:1",
    (color, surface) => {
      const tint = mixHex(tokens[color], tokens[surface], TINT_ALPHA);
      expect(contrastRatio(tokens[color], tint)).toBeGreaterThanOrEqual(4.5);
    },
  );

  // Ответ ассистента: обычный текст и заголовки на синей подложке поверх панели.
  it.each(["foreground", "heading"])("%s на синей подложке ассистента не ниже 4.5:1", (text) => {
    const tint = mixHex(tokens.info, tokens.popover, TINT_ALPHA);
    expect(contrastRatio(tokens[text], tint)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(RING_PAIRS)("кольцо фокуса %s на %s не ниже 3:1", (ring, background) => {
    expect(contrastRatio(tokens[ring], tokens[background])).toBeGreaterThanOrEqual(3);
  });
});
