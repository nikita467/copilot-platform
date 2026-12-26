"use client";

import { MoonIcon, SunIcon } from "lucide-react";
import { useLayoutEffect } from "react";

import { readCurrentTheme, readStoredTheme } from "@/components/shared/theme/theme-store";
import { useSaveTheme } from "@/components/shared/theme/use-save-theme";
import { Button } from "@/components/ui/button";
import { applyTheme, toggleTheme } from "@/lib/theme";
import messages from "@/messages/ru.json";

const t = messages.ThemeToggle;

export function ThemeToggle() {
  const { status, changeTheme } = useSaveTheme();

  // В режиме разработки React при повторном монтировании сбрасывает класс на <html>,
  // поэтому применяем сохранённую тему ещё раз до отрисовки. В продакшене это ничего не меняет.
  useLayoutEffect(() => {
    applyTheme(document.documentElement, readStoredTheme());
  }, []);

  // Иконку выбирает CSS (класс dark), а не состояние React: так сервер и браузер
  // рисуют одинаковую разметку и не возникает ошибки гидратации.
  return (
    <div className="relative">
      <Button
        variant="outline"
        size="icon"
        aria-label={t.label}
        title={t.label}
        onClick={() => void changeTheme(toggleTheme(readCurrentTheme()))}
      >
        <SunIcon aria-hidden className="hidden dark:block" />
        <MoonIcon aria-hidden className="dark:hidden" />
      </Button>
      {status === "error" && (
        <p
          role="alert"
          className="absolute top-full right-0 z-50 mt-2 w-56 rounded-lg border bg-popover p-3 text-sm text-destructive shadow-md"
        >
          {t.saveError}
        </p>
      )}
    </div>
  );
}
