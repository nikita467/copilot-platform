"use client";

import { useEffect } from "react";

import { showTheme } from "@/components/shared/theme/theme-store";
import type { Theme } from "@/lib/theme";

/** Последняя тема, о которой сказал сервер. Живёт, пока страницу не перезагрузят. */
let lastFromServer: Theme | null = null;

/**
 * Применяет тему, сохранённую в базе: человек мог выбрать её на другом устройстве.
 * Одно и то же значение второй раз не применяет: оно могло устареть, если тему с тех пор
 * сменили кнопкой, а каркас страницы ещё прежний.
 */
export function ThemeSync({ theme }: { theme: Theme | null }) {
  useEffect(() => {
    if (theme === null || theme === lastFromServer) return;
    lastFromServer = theme;
    showTheme(theme);
  }, [theme]);

  return null;
}
