import { BellIcon } from "lucide-react";
import { connection } from "next/server";
import { Suspense } from "react";

import { loadNotificationSummary } from "@/app/(app)/notifications/controller";
import { NotificationBellPopover } from "@/components/shared/notifications/notification-bell-popover";
import { Button } from "@/components/ui/button";
import messages from "@/messages/ru.json";

async function LoadedBell() {
  // Ждём настоящего запроса: при сборке базы нет, и счётчик нельзя запечь в страницу.
  await connection();
  return <NotificationBellPopover summary={await loadNotificationSummary()} />;
}

/** Колокольчик в шапке. Пока счётчик грузится, на его месте неактивная кнопка. */
export function NotificationBell() {
  return (
    <Suspense
      fallback={
        <Button variant="outline" size="icon" disabled aria-label={messages.Notifications.bell}>
          <BellIcon aria-hidden />
        </Button>
      }
    >
      <LoadedBell />
    </Suspense>
  );
}
