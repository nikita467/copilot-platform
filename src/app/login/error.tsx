"use client";

import { useEffect } from "react";

import { ErrorState } from "@/components/shared/error-state";
import messages from "@/messages/ru.json";

const t = messages.Auth;

/** Экран ошибки страницы входа: например, база не ответила. */
export default function LoginError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex flex-1 flex-col justify-center p-4">
      <ErrorState title={t.loadErrorTitle} description={t.loadErrorDescription} onRetry={retry} />
    </main>
  );
}
