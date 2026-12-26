import { connection } from "next/server";
import { Suspense } from "react";

import { ThemeSync } from "@/components/shared/theme/theme-sync";
import { getCurrentUser } from "@/lib/current-member";
import { logActionError } from "@/lib/log-action-error";
import type { Theme } from "@/lib/theme";

/** null — база не ответила: остаёмся на теме, которую помнит браузер. */
async function loadSavedTheme(): Promise<Theme | null> {
  await connection();
  try {
    return (await getCurrentUser()).theme;
  } catch (error) {
    logActionError(error);
    return null;
  }
}

async function LoadedTheme() {
  return <ThemeSync theme={await loadSavedTheme()} />;
}

/** Тема вошедшего человека из базы. Страницу не задерживает. */
export function SavedTheme() {
  return (
    <Suspense fallback={null}>
      <LoadedTheme />
    </Suspense>
  );
}
