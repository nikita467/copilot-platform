import { countLabel } from "@/lib/plural";
import messages from "@/messages/ru.json";
import type { SearchResults } from "@/modules/search/types";

// Тексты поиска, которые зависят от данных. Чистые функции: их легко проверить тестами.

const t = messages.Search;

/** «Найдено: 2 задачи, 1 человек» или «Ничего не найдено по запросу «…»». */
export function describeResults(query: string, results: SearchResults): string {
  if (results.tasks.length === 0 && results.people.length === 0) {
    return t.nothingFound.replace("{query}", query);
  }
  return t.found
    .replace("{tasks}", countLabel(results.tasks.length, t.taskCount))
    .replace("{people}", countLabel(results.people.length, t.personCount));
}

/** То, на чём сейчас фокус: поле ввода, многострочное поле, список или редактируемый блок. */
type FocusTarget = { tagName?: string; isContentEditable?: boolean } | null;

const TYPING_TAGS = new Set(["INPUT", "TEXTAREA", "SELECT"]);

/**
 * Человек сейчас печатает? Тогда «/» — это просто символ, а не переход в поиск:
 * иначе в названии задачи нельзя было бы написать «А/Б-тест».
 */
export function isTypingTarget(target: FocusTarget): boolean {
  if (!target) return false;
  return Boolean(target.isContentEditable) || TYPING_TAGS.has(target.tagName ?? "");
}

type PressedKey = Pick<KeyboardEvent, "key" | "code" | "ctrlKey" | "altKey" | "metaKey">;

/**
 * Нажали клавишу поиска? Это символ «/» в любой раскладке или та же клавиша в русской, где она
 * даёт точку. По одной клавише (code) судить нельзя: в немецкой раскладке на этом месте «-».
 * С Ctrl, Alt или Cmd — чужое сочетание клавиш.
 */
export function isSearchShortcut({ key, code, ctrlKey, altKey, metaKey }: PressedKey): boolean {
  if (ctrlKey || altKey || metaKey) return false;
  return key === "/" || (code === "Slash" && key === ".");
}
