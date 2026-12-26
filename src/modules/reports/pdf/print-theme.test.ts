import { readFileSync } from "node:fs";

import { expect, it } from "vitest";

import { contrastRatio } from "@/lib/contrast";

import { PRINT_COLORS } from "./print-theme";

const kebab = (name: string) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

it("цвета печати совпадают со светлой темой сайта", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  const light = css.slice(css.indexOf(":root {"), css.indexOf("}", css.indexOf(":root {")));
  for (const [name, color] of Object.entries(PRINT_COLORS)) {
    expect(light, name).toContain(`--${kebab(name)}: ${color};`);
  }
});

it("текст на белой бумаге контрастный", () => {
  const { foreground, heading, mutedForeground, destructive, warning, success } = PRINT_COLORS;
  for (const color of [foreground, heading, mutedForeground, destructive, warning, success]) {
    expect(contrastRatio(color, "#ffffff"), color).toBeGreaterThanOrEqual(4.5);
  }
});
