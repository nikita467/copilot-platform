import path from "node:path";

import { Font } from "@react-pdf/renderer";

import { FONT_FAMILY } from "./print-theme";

// Встроенные шрифты PDF не знают кириллицы, поэтому Inter лежит рядом (fonts/, лицензия OFL).
// В сборку для сервера файлы попадают благодаря outputFileTracingIncludes в next.config.ts.
const FONTS_DIR = path.join(process.cwd(), "src/modules/reports/pdf/fonts");

/** Длиннее в строке не поместится: ссылку или слово без пробелов придётся разорвать. */
const LONGEST_WORD = 30;

/** По умолчанию слова переносятся по английским правилам. Обычные слова не рвём, длинные режем. */
export function splitWord(word: string): string[] {
  const letters = Array.from(word);
  if (letters.length <= LONGEST_WORD) return [word];
  const parts: string[] = [];
  for (let start = 0; start < letters.length; start += LONGEST_WORD) {
    parts.push(letters.slice(start, start + LONGEST_WORD).join(""));
  }
  return parts;
}

let registered = false;

export function registerFonts(): void {
  if (registered) return;
  Font.register({
    family: FONT_FAMILY,
    fonts: [
      { src: path.join(FONTS_DIR, "Inter-Regular.ttf"), fontWeight: 400 },
      { src: path.join(FONTS_DIR, "Inter-SemiBold.ttf"), fontWeight: 600 },
    ],
  });
  Font.registerHyphenationCallback(splitWord);
  registered = true;
}
