export const THEMES = ["dark", "light"] as const;
export type Theme = (typeof THEMES)[number];

/** Ключ в localStorage. Тот же ключ читает public/theme-init.js — менять вместе. */
export const THEME_STORAGE_KEY = "theme";

export const DEFAULT_THEME: Theme = "dark";

/** Превращает сохранённое значение в тему. Всё непонятное считаем темой по умолчанию. */
export function parseTheme(value: string | null | undefined): Theme {
  return value === "light" || value === "dark" ? value : DEFAULT_THEME;
}

export function toggleTheme(theme: Theme): Theme {
  return theme === "dark" ? "light" : "dark";
}

/** Тема включается классом .dark на <html>: так устроены токены в globals.css. */
export function applyTheme(root: Element, theme: Theme): void {
  root.classList.toggle("dark", theme === "dark");
}
