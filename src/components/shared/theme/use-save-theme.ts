"use client";

import { useRef, useState } from "react";

import { saveThemeAction } from "@/app/(app)/settings/actions";
import { showTheme } from "@/components/shared/theme/theme-store";
import type { Theme } from "@/lib/theme";

export type SaveThemeStatus = "idle" | "saving" | "saved" | "error";

/**
 * Меняет тему сразу, а сохраняет следом: ждать сервер, чтобы увидеть цвет, незачем.
 * При быстрых нажатиях статус показываем только для последнего выбора.
 */
export function useSaveTheme() {
  const [status, setStatus] = useState<SaveThemeStatus>("idle");
  const lastRequest = useRef(0);

  async function changeTheme(theme: Theme) {
    showTheme(theme);
    const request = ++lastRequest.current;
    setStatus("saving");
    let saved = false;
    try {
      saved = await saveThemeAction(theme);
    } catch (error) {
      console.error(error);
    }
    if (request === lastRequest.current) setStatus(saved ? "saved" : "error");
  }

  return { status, changeTheme };
}
