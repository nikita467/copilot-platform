"use client";

import { PencilIcon } from "lucide-react";
import { useCallback, useRef, useState } from "react";

import type { RoomActionState } from "@/app/(app)/rooms/[id]/room-action-state";
import { RoomOutcomes } from "@/components/shared/rooms/room-page/outcomes/room-outcomes";
import { DeleteRetroCardButton } from "@/components/shared/rooms/room-page/retro/delete-retro-card-button";
import { EditRetroCardForm } from "@/components/shared/rooms/room-page/retro/edit-retro-card-form";
import { Button } from "@/components/ui/button";
import { fillTemplate } from "@/lib/fill-template";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";
import { prefillFromCard } from "@/modules/rooms/outcome-prefill";
import type { RetroCardView } from "@/modules/rooms/types";

const t = messages.Rooms.room.retro;

type RetroCardProps = {
  roomId: string;
  roomTitle: string;
  card: RetroCardView;
  viewerId: string;
  /** Участник: может сделать из карточки задачу или запись. */
  canConvert: boolean;
  /** Ответ на удаление: карточка исчезнет, поэтому сообщение показывает колонка. */
  onDeleteResult: (state: RoomActionState) => void;
};

/**
 * Карточка ретро: текст, автор, кнопки-иконки «Изменить» и «Удалить» для тех, кому можно,
 * и итоги — задача или запись из карточки.
 */
export function RetroCard({
  roomId,
  roomTitle,
  card,
  viewerId,
  canConvert,
  onDeleteResult,
}: RetroCardProps) {
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState("");
  const editRef = useRef<HTMLButtonElement>(null);
  const textId = `retro-card-${card.id}`;
  const formId = `${textId}-edit`;
  const authorName =
    card.author.id === viewerId
      ? fillTemplate(t.you, { name: card.author.name })
      : card.author.name;

  const finishEditing = useCallback((message: string) => {
    setEditing(false);
    setNotice(message);
    // Кнопка вернётся после перерисовки: ждём кадр, чтобы фокус не потерялся.
    requestAnimationFrame(() => editRef.current?.focus());
  }, []);
  const cancelEditing = useCallback(() => finishEditing(""), [finishEditing]);

  return (
    <li className="flex flex-col gap-2 rounded-lg border bg-background p-3">
      {editing ? (
        <EditRetroCardForm
          id={formId}
          roomId={roomId}
          cardId={card.id}
          text={card.text}
          onDone={finishEditing}
          onCancel={cancelEditing}
        />
      ) : (
        <p id={textId} className="text-sm break-words whitespace-pre-line">
          {card.text}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          {fillTemplate(t.author, { name: authorName })}
          <span aria-hidden> · </span>
          <time dateTime={card.createdAt}>{formatDateTime(new Date(card.createdAt))}</time>
        </p>
        {!editing && (card.can.edit || card.can.delete) && (
          <div className="flex gap-1">
            {card.can.edit && (
              <Button
                ref={editRef}
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={t.edit.button}
                aria-describedby={textId}
                onClick={() => {
                  setNotice("");
                  setEditing(true);
                }}
              >
                <PencilIcon aria-hidden />
              </Button>
            )}
            {card.can.delete && (
              <DeleteRetroCardButton
                roomId={roomId}
                cardId={card.id}
                describedBy={textId}
                onResult={onDeleteResult}
              />
            )}
          </div>
        )}
      </div>
      {!editing && (
        <RoomOutcomes
          roomId={roomId}
          source={{ kind: "retro_card", id: card.id }}
          describedBy={textId}
          outcomes={card.outcomes}
          canConvert={canConvert}
          prefill={prefillFromCard({
            roomTitle,
            columnTitle: t.columns[card.column],
            authorName: card.author.name,
            text: card.text,
          })}
        />
      )}
      {/* Всегда в разметке, чтобы скринридер заметил появление текста. */}
      <p role="status" className={cn("text-xs", notice ? "min-h-4" : "sr-only")}>
        {notice}
      </p>
    </li>
  );
}
