"use client";

import { Trash2Icon } from "lucide-react";
import { useRef, useState, useTransition } from "react";

import { deleteRetroCardAction } from "@/app/(app)/rooms/[id]/retro-actions";
import type { RoomActionState } from "@/app/(app)/rooms/[id]/room-action-state";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import messages from "@/messages/ru.json";

const t = messages.Rooms.room.retro.delete;

type DeleteRetroCardButtonProps = {
  roomId: string;
  cardId: string;
  /** id текста карточки: скринридер прочитает, какую карточку удаляем. */
  describedBy: string;
  onResult: (state: RoomActionState) => void;
};

/** Кнопка-иконка «Удалить» с подтверждением во всплывающем окне. Права проверяет сервис. */
export function DeleteRetroCardButton({
  roomId,
  cardId,
  describedBy,
  onResult,
}: DeleteRetroCardButtonProps) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const confirmedRef = useRef(false);

  function confirm() {
    // Фокус на кнопку ставим сами и сразу: иначе окно вернуло бы его позже, уже после того,
    // как колонка перевела фокус на свой заголовок, и он остался бы на исчезающей карточке.
    confirmedRef.current = true;
    setOpen(false);
    triggerRef.current?.focus();
    startTransition(async () => onResult(await deleteRetroCardAction(roomId, cardId)));
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) confirmedRef.current = false;
        setOpen(next && !pending);
      }}
    >
      <PopoverTrigger
        render={
          <Button
            ref={triggerRef}
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={pending ? t.deleting : t.button}
            aria-describedby={describedBy}
            aria-disabled={pending}
          />
        }
      >
        <Trash2Icon aria-hidden />
      </PopoverTrigger>
      <PopoverContent
        align="end"
        // «Отмена» и Escape возвращают фокус на кнопку как обычно, подтверждение — нет (см. confirm).
        finalFocus={() => !confirmedRef.current}
        className="w-72 gap-3 p-4"
      >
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
  );
}
