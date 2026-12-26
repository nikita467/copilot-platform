"use client";

import { RotateCwIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { fillTemplate } from "@/lib/fill-template";
import { formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";

const t = messages.Rooms.room;

/**
 * «Обновить»: комната не обновляется сама, новые голоса подтягиваются по кнопке.
 * Время берём из данных сервера (loadedAt), поэтому «Обновлено в …» — это время самих данных.
 */
export function RefreshButton({ loadedAt }: { loadedAt: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [requested, setRequested] = useState(false);

  function refresh() {
    if (pending) return;
    setRequested(true);
    startTransition(() => router.refresh());
  }

  let message = "";
  if (pending) message = t.refreshing;
  else if (requested) message = fillTemplate(t.refreshed, { time: formatTime(new Date(loadedAt)) });

  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* Всегда в разметке, чтобы скринридер заметил появление текста. */}
      <p role="status" className="text-sm text-muted-foreground">
        {message}
      </p>
      <Button
        type="button"
        variant="outline"
        onClick={refresh}
        aria-disabled={pending}
        className={cn(pending && "cursor-wait")}
      >
        <RotateCwIcon
          aria-hidden
          data-icon="inline-start"
          className={cn(pending && "motion-safe:animate-spin")}
        />
        {t.refresh}
      </Button>
    </div>
  );
}
