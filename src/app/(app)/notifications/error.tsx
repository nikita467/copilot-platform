"use client";

import { useEffect } from "react";

import { ErrorState } from "@/components/shared/error-state";
import messages from "@/messages/ru.json";

const t = messages.Notifications;

type NotificationsErrorProps = { error: unknown; retry: () => void };

/** Экран ошибки раздела «Уведомления». «Повторить» заново загружает данные с сервера. */
export default function NotificationsError({ error, retry }: NotificationsErrorProps) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return <ErrorState title={t.errorTitle} description={t.errorDescription} onRetry={retry} />;
}
