"use client";

import { CheckIcon } from "lucide-react";
import { useActionState, useState } from "react";

import { castVoteAction } from "@/app/(app)/rooms/[id]/actions";
import { INITIAL_ROOM_ACTION_STATE } from "@/app/(app)/rooms/[id]/room-action-state";
import { Button } from "@/components/ui/button";
import { formatHours } from "@/lib/format";
import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";
import { VOTE_SCALE_HOURS, type VoteHours } from "@/modules/rooms/types";

const t = messages.Rooms.room.vote;

/** Вариант шкалы. Выбранный — заливка и галочка: не только цветом. Фокус виден на всей «таблетке». */
const OPTION =
  "group inline-flex h-8 min-w-14 cursor-pointer items-center justify-center gap-1 rounded-lg border border-input px-3 text-sm font-medium transition-colors hover:bg-muted has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:border-ring has-focus-visible:ring-3 has-focus-visible:ring-ring/50";

type VoteFormProps = {
  roomId: string;
  itemId: string;
  taskTitle: string;
  myVote: VoteHours | null;
};

/**
 * Голос по шкале часов. Это обычные радиокнопки: Tab заходит в группу, стрелки выбирают,
 * Enter или кнопка «Проголосовать» отправляют. Голос можно поменять, пока комната открыта.
 */
export function VoteForm({ roomId, itemId, taskTitle, myVote }: VoteFormProps) {
  const [state, dispatch, pending] = useActionState(
    castVoteAction.bind(null, roomId, itemId),
    INITIAL_ROOM_ACTION_STATE,
  );
  // Управляемый выбор: после отправки форма не сбрасывается к старому голосу.
  const [selected, setSelected] = useState<VoteHours | null>(myVote);

  return (
    <form action={dispatch} className="flex flex-col gap-2">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">
          {t.legend}
          <span className="sr-only">: {taskTitle}</span>
        </legend>
        <div className="flex flex-wrap gap-2">
          {VOTE_SCALE_HOURS.map((hours) => (
            <label key={hours} className={OPTION}>
              <input
                type="radio"
                name="hours"
                value={hours}
                checked={selected === hours}
                onChange={() => setSelected(hours)}
                className="sr-only"
              />
              <CheckIcon aria-hidden className="hidden size-3.5 group-has-checked:inline" />
              {formatHours(hours)}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button
          type="submit"
          size="sm"
          aria-disabled={pending || selected === null}
          onClick={(event) => {
            if (pending || selected === null) event.preventDefault();
          }}
          className={cn(pending && "cursor-wait")}
        >
          {myVote === null ? t.submit : t.change}
        </Button>
        {/* Всегда в разметке, чтобы скринридер заметил появление текста. */}
        <p
          role="status"
          className={cn("min-h-5 text-sm", state.isError ? "text-destructive" : "text-foreground")}
        >
          {pending ? t.saving : state.message}
        </p>
      </div>
    </form>
  );
}
