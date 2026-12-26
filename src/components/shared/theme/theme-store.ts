import { applyTheme, parseTheme, type Theme, THEME_STORAGE_KEY } from "@/lib/theme";

// Тема в браузере. Что сейчас на экране, говорит класс на <html>: по нему кнопка в шапке и
// настройки всегда показывают одно и то же. localStorage — память браузера до ответа сервера.

export function readStoredTheme(): Theme {
  try {
    return parseTheme(localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return parseTheme(null);
  }
}

export function readCurrentTheme(): Theme {
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

/** Показывает тему и запоминает её в этом браузере, чтобы при загрузке не было «мигания». */
export function showTheme(theme: Theme): void {
  applyTheme(document.documentElement, theme);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Хранилище недоступно: после перезагрузки тему подскажет сервер.
  }
}

/** Сообщает о смене темы, кто бы её ни сменил. */
export function subscribeToTheme(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ["class"] });
  return () => observer.disconnect();
}
