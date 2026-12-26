"use client";

import { useEffect } from "react";

import { ErrorState } from "@/components/shared/error-state";
import messages from "@/messages/ru.json";

const t = messages.TasksPage;

/** Экран ошибки раздела «Задачи». «Повторить» заново загружает данные с сервера. */
export default function TasksError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return <ErrorState title={t.errorTitle} description={t.errorDescription} onRetry={retry} />;
}
