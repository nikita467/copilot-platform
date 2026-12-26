import messages from "@/messages/ru.json";

export const MAIN_CONTENT_ID = "main-content";

/**
 * Первая ссылка на странице: с клавиатуры можно сразу перейти к содержимому, минуя меню и шапку.
 * Невидима, пока на неё не попал фокус (первое нажатие Tab).
 */
export function SkipLink() {
  return (
    <a
      href={`#${MAIN_CONTENT_ID}`}
      className="sr-only rounded-lg border border-border bg-background px-3 py-2 text-sm font-medium text-heading shadow-lg outline-none focus-visible:not-sr-only focus-visible:fixed focus-visible:top-2 focus-visible:left-2 focus-visible:z-50 focus-visible:ring-3 focus-visible:ring-ring"
    >
      {messages.AppShell.skipToContent}
    </a>
  );
}
