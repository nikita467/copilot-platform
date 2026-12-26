"use client";

import { useSyncExternalStore } from "react";

import { readCurrentTheme, subscribeToTheme } from "@/components/shared/theme/theme-store";
import { useSaveTheme } from "@/components/shared/theme/use-save-theme";
import { type Theme, THEMES } from "@/lib/theme";
import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";

const t = messages.Settings.theme;

const STATUS_TEXT = { idle: null, saving: t.saving, saved: t.saved, error: t.saveError };

/** Тема на экране. На сервере она неизвестна, поэтому там не выбрано ничего. */
function useCurrentTheme(): Theme | null {
  return useSyncExternalStore<Theme | null>(subscribeToTheme, readCurrentTheme, () => null);
}

/** Выбор темы. Обычные радиокнопки: стрелки и озвучивание браузер делает сам. */
export function ThemePicker() {
  const current = useCurrentTheme();
  const { status, changeTheme } = useSaveTheme();

  return (
    <div className="flex flex-col gap-3">
      <fieldset aria-describedby="theme-description" className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">{t.legend}</legend>
        <div className="flex flex-wrap gap-3">
          {THEMES.map((theme) => (
            <label
              key={theme}
              className="flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-input px-3 text-sm has-checked:border-primary has-checked:bg-muted has-focus-visible:ring-3 has-focus-visible:ring-ring"
            >
              <input
                type="radio"
                name="theme"
                value={theme}
                checked={theme === current}
                onChange={() => void changeTheme(theme)}
                className="size-4 accent-primary outline-none"
              />
              {t.options[theme]}
            </label>
          ))}
        </div>
      </fieldset>
      {/* Всегда в разметке, чтобы скринридер заметил появление текста. */}
      <p
        role="status"
        className={cn("min-h-5 text-sm", status === "error" ? "text-destructive" : "")}
      >
        {STATUS_TEXT[status]}
      </p>
    </div>
  );
}
