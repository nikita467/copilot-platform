"use client";

import { useEffect } from "react";

import { ErrorState } from "@/components/shared/error-state";
import messages from "@/messages/ru.json";

const t = messages.Team;

/** Экран ошибки раздела «Команда» и страницы участника. «Повторить» заново загружает данные. */
export default function TeamError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return <ErrorState title={t.errorTitle} description={t.errorDescription} onRetry={retry} />;
}
