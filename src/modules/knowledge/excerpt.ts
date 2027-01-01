import { CASE_TYPE, type CaseExcerpt, type EntryContent } from "@/modules/knowledge/types";

/** Сколько символов каждого поля разбора отдаём в список. Целиком они на странице записи. */
export const CASE_EXCERPT_MAX_LENGTH = 160;

/** Начало текста. Режем по символам, а не по кодам, чтобы не разрезать эмодзи. */
export function toExcerpt(text: string, maxLength: number): string {
  const symbols = [...text];
  if (symbols.length <= maxLength) return text;
  return `${symbols.slice(0, maxLength).join("").trimEnd()}…`;
}

/** То же одной строкой: переносы и лишние пробелы — один пробел. */
const toLine = (text: string) =>
  toExcerpt(text.replace(/\s+/g, " ").trim(), CASE_EXCERPT_MAX_LENGTH);

const toOptionalLine = (text: string | null) => (text === null ? null : toLine(text));

/** Выдержка для списка. У записей с обычным текстом её нет. */
export function toCaseExcerpt(content: EntryContent): CaseExcerpt | null {
  if (content.type !== CASE_TYPE) return null;
  return {
    problem: toLine(content.problem),
    actions: toOptionalLine(content.actions),
    result: toOptionalLine(content.result),
  };
}
