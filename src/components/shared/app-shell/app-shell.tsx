import type { ReactNode } from "react";

import { AppHeader } from "@/components/shared/app-shell/app-header";
import { AppSidebar } from "@/components/shared/app-shell/app-sidebar";
import { MAIN_CONTENT_ID, SkipLink } from "@/components/shared/app-shell/skip-link";
import { SavedTheme } from "@/components/shared/theme/saved-theme";
import { Tour } from "@/components/shared/tour/tour";
import { AssistantProvider } from "@/components/shared/assistant/assistant-provider";

/** Каркас приложения: меню слева, справа шапка и содержимое раздела. */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <AssistantProvider>
      <SavedTheme />
      <div className="flex min-h-svh flex-1">
        <SkipLink />
        <AppSidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <AppHeader />
          {/* tabIndex={-1}: после «Перейти к содержимому» фокус встаёт сюда, и Tab идёт по разделу. */}
          <main id={MAIN_CONTENT_ID} tabIndex={-1} className="flex-1 p-4 outline-none md:p-6">
            {children}
          </main>
          <Tour />
        </div>
      </div>
    </AssistantProvider>
  );
}
