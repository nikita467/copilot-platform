"use client";

import { PlusIcon } from "lucide-react";
import { useActionState } from "react";

import { addAgendaItemAction } from "@/app/(app)/rooms/[id]/actions";
import { INITIAL_ROOM_ACTION_STATE } from "@/app/(app)/rooms/[id]/room-action-state";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";
import type { BacklogTask } from "@/modules/rooms/types";

const t = messages.Rooms.room.agenda.add;

const SELECT_ID = "agenda-task";

type AddAgendaItemFormProps = { roomId: string; tasks: BacklogTask[] };

/** Ведущий выбирает задачу из бэклога и добавляет её в конец повестки. */
export function AddAgendaItemForm({ roomId, tasks }: AddAgendaItemFormProps) {
  const [state, dispatch, pending] = useActionState(
    addAgendaItemAction.bind(null, roomId),
    INITIAL_ROOM_ACTION_STATE,
  );

  return (
    <form action={dispatch} noValidate className="flex flex-col gap-2">
      {tasks.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t.empty}</p>
      ) : (
        <>
          <Label htmlFor={SELECT_ID}>{t.label}</Label>
          <div className="flex flex-wrap gap-2">
            <NativeSelect
              id={SELECT_ID}
              name="taskId"
              defaultValue=""
              aria-invalid={state.isError || undefined}
              className="w-full sm:w-96"
            >
              <NativeSelectOption value="" disabled>
                {t.placeholder}
              </NativeSelectOption>
              {tasks.map((task) => (
                <NativeSelectOption key={task.id} value={task.id}>
                  {task.title}
                </NativeSelectOption>
              ))}
            </NativeSelect>
            <Button
              type="submit"
              aria-disabled={pending}
              onClick={(event) => {
                if (pending) event.preventDefault();
              }}
              className={cn(pending && "cursor-wait")}
            >
              <PlusIcon aria-hidden data-icon="inline-start" />
              {pending ? t.submitting : t.submit}
            </Button>
          </div>
        </>
      )}
      {/* Всегда в разметке, чтобы скринридер заметил появление текста. */}
      <p
        role="status"
        className={cn("min-h-5 text-sm", state.isError ? "text-destructive" : "text-foreground")}
      >
        {state.message}
      </p>
    </form>
  );
}
