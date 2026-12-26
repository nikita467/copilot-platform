"use client";

import { useCallback, useState } from "react";

import {
  INITIAL_ROOM_ACTION_STATE,
  type RoomActionState,
} from "@/app/(app)/rooms/[id]/room-action-state";
import { AddRetroCardForm } from "@/components/shared/rooms/room-page/retro/add-retro-card-form";
import { RetroCard } from "@/components/shared/rooms/room-page/retro/retro-card";
import { countLabel } from "@/lib/plural";
import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";
import type { RetroCardView, RetroColumn as Column } from "@/modules/rooms/types";

const t = messages.Rooms.room.retro;

type RetroColumnProps = {
  roomId: string;
  roomTitle: string;
  column: Column;
  cards: RetroCardView[];
  viewerId: string;
  canAdd: boolean;
  canConvert: boolean;
};

/** Колонка доски: заголовок с числом карточек, карточки по времени и форма новой карточки. */
export function RetroColumn({
  roomId,
  roomTitle,
  column,
  cards,
  viewerId,
  canAdd,
  canConvert,
}: RetroColumnProps) {
  const [deleteState, setDeleteState] = useState<RoomActionState>(INITIAL_ROOM_ACTION_STATE);
  const headingId = `retro-column-${column}`;

  // Удалённая карточка пропадёт вместе с кнопкой: фокус — на заголовок колонки, чтобы не потерялся.
  const handleDeleteResult = useCallback(
    (state: RoomActionState) => {
      setDeleteState(state);
      if (!state.isError) document.getElementById(headingId)?.focus();
    },
    [headingId],
  );

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-3 rounded-xl border bg-card p-4 text-card-foreground"
    >
      <h3 id={headingId} tabIndex={-1} className="flex flex-col outline-none">
        <span className="text-base font-medium">{t.columns[column]}</span>
        <span className="text-xs font-normal text-muted-foreground">
          {countLabel(cards.length, t.cardsCount)}
        </span>
      </h3>
      {/* Всегда в разметке, чтобы скринридер заметил появление текста. */}
      <p
        role="status"
        className={cn(
          "text-sm",
          deleteState.isError ? "text-destructive" : "text-foreground",
          !deleteState.message && "sr-only",
        )}
      >
        {deleteState.message}
      </p>
      {cards.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t.empty}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {cards.map((card) => (
            <RetroCard
              key={card.id}
              roomId={roomId}
              roomTitle={roomTitle}
              card={card}
              viewerId={viewerId}
              canConvert={canConvert}
              onDeleteResult={handleDeleteResult}
            />
          ))}
        </ul>
      )}
      {canAdd && <AddRetroCardForm roomId={roomId} column={column} />}
    </section>
  );
}
