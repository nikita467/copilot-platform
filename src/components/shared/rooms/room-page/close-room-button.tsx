"use client";

import { LockIcon } from "lucide-react";
import { startTransition, useActionState, useEffect, useState } from "react";

import { closeRoomAction } from "@/app/(app)/rooms/[id]/actions";
import { INITIAL_ROOM_ACTION_STATE } from "@/app/(app)/rooms/[id]/room-action-state";
import { ROOM_HEADING_ID } from "@/components/shared/rooms/room-page/room-header";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";

const t = messages.Rooms.room.close;

type CloseRoomButtonProps = {
  roomId: string;
  /** Комната уже закрыта: кнопки нет, остаётся только сообщение о результате. */
  closed: boolean;
};

/**
 * «Закрыть комнату» с подтверждением во всплывающем окне. Показываем только ведущему,
 * но право закрывать всё равно проверяет сервис.
 */
export function CloseRoomButton({ roomId, closed }: CloseRoomButtonProps) {
  const [open, setOpen] = useState(false);
  const [state, dispatch, pending] = useActionState(
    closeRoomAction.bind(null, roomId),
    INITIAL_ROOM_ACTION_STATE,
  );

  // Кнопка исчезла вместе с открытой комнатой: переводим фокус на заголовок, чтобы он не потерялся.
  useEffect(() => {
    if (state.message && !state.isError) document.getElementById(ROOM_HEADING_ID)?.focus();
  }, [state]);

  function confirm() {
    setOpen(false);
    startTransition(() => dispatch());
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <p
        role="status"
        className={cn("text-sm", state.isError ? "text-destructive" : "text-muted-foreground")}
      >
        {pending ? t.closing : state.message}
      </p>
      {!closed && (
        <Popover open={open} onOpenChange={(next) => setOpen(next && !pending)}>
          <PopoverTrigger
            render={<Button type="button" variant="outline" aria-disabled={pending} />}
          >
            <LockIcon aria-hidden data-icon="inline-start" />
            {t.button}
          </PopoverTrigger>
          <PopoverContent align="end" className="w-80 gap-3 p-4">
            <PopoverTitle>{t.title}</PopoverTitle>
            <p className="text-sm text-muted-foreground">{t.description}</p>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                {t.cancel}
              </Button>
              <Button type="button" variant="destructive" onClick={confirm}>
                {t.confirm}
              </Button>
            </div>
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
}
