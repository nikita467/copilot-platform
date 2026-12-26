"use client";

import { PencilIcon } from "lucide-react";
import { useCallback, useRef, useState } from "react";

import type { DecisionFormState } from "@/app/(app)/rooms/[id]/room-action-state";
import { DecisionForm } from "@/components/shared/rooms/room-page/decision-form";
import { RoomOutcomes } from "@/components/shared/rooms/room-page/outcomes/room-outcomes";
import { Button } from "@/components/ui/button";
import { fillTemplate } from "@/lib/fill-template";
import { formatDateTime, formatHours } from "@/lib/format";
import messages from "@/messages/ru.json";
import { prefillFromDecision } from "@/modules/rooms/outcome-prefill";
import type { AgendaItemView } from "@/modules/rooms/types";

const t = messages.Rooms.room.decision;
const o = messages.Rooms.room.outcomes;

type DecisionBlockProps = {
  roomId: string;
  roomTitle: string;
  item: Pick<AgendaItemView, "id" | "taskTitle" | "decision" | "outcomes">;
  /** Ведущий в открытой комнате: может записать или поправить решение. */
  canManage: boolean;
  /** Участник: может сделать из решения задачу или запись. */
  canConvert: boolean;
  averageHours: number | null;
};

type DecisionTextProps = { id: string; decision: NonNullable<AgendaItemView["decision"]> };

function DecisionText({ id, decision }: DecisionTextProps) {
  return (
    <div className="flex flex-col gap-1">
      <p id={id} className="text-sm break-words whitespace-pre-line">
        {decision.text}
      </p>
      <p className="text-xs text-muted-foreground">
        {decision.hours !== null && (
          <>
            {fillTemplate(t.hours, { hours: formatHours(decision.hours) })}
            <span aria-hidden> · </span>
          </>
        )}
        {fillTemplate(t.decidedAt, { date: formatDateTime(new Date(decision.decidedAt)) })}
      </p>
    </div>
  );
}

/** Решение по пункту. Ведущий открывает форму кнопкой; после сохранения фокус возвращается на неё. */
export function DecisionBlock({
  roomId,
  roomTitle,
  item,
  canManage,
  canConvert,
  averageHours,
}: DecisionBlockProps) {
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState("");
  const toggleRef = useRef<HTMLButtonElement>(null);
  const formId = `decision-${item.id}`;
  const textId = `${formId}-text`;
  const { decision } = item;

  const finish = useCallback((message: string) => {
    setEditing(false);
    setNotice(message);
    toggleRef.current?.focus();
  }, []);

  const handleDone = useCallback(
    (result: NonNullable<DecisionFormState["result"]>) =>
      finish(result === "saved" ? t.saved : t.unchanged),
    [finish],
  );

  return (
    <div className="flex flex-col gap-3 border-t pt-4">
      <h4 className="text-sm font-medium">{t.title}</h4>
      {decision ? (
        <>
          <DecisionText id={textId} decision={decision} />
          <RoomOutcomes
            roomId={roomId}
            source={{ kind: "agenda_item", id: item.id }}
            describedBy={textId}
            outcomes={item.outcomes}
            canConvert={canConvert}
            prefill={prefillFromDecision({ roomTitle, taskTitle: item.taskTitle, decision })}
            hoursHint={
              decision.hours === null
                ? undefined
                : fillTemplate(o.hoursHint, { hours: formatHours(decision.hours) })
            }
          />
        </>
      ) : (
        <p className="text-sm text-muted-foreground">{t.none}</p>
      )}

      {canManage && (
        <>
          <Button
            ref={toggleRef}
            type="button"
            variant="outline"
            size="sm"
            aria-expanded={editing}
            aria-controls={editing ? formId : undefined}
            onClick={() => {
              setEditing((open) => !open);
              setNotice("");
            }}
            className="self-start"
          >
            <PencilIcon aria-hidden data-icon="inline-start" />
            {decision ? t.edit : t.record}
            <span className="sr-only">: {item.taskTitle}</span>
          </Button>
          {editing && (
            <DecisionForm
              id={formId}
              roomId={roomId}
              itemId={item.id}
              initial={{ text: decision?.text ?? "", hours: decision?.hours?.toString() ?? "" }}
              averageHours={averageHours}
              onDone={handleDone}
              onCancel={() => finish("")}
            />
          )}
          {/* Всегда в разметке, чтобы скринридер заметил появление текста. */}
          <p role="status" className="min-h-5 text-sm">
            {notice}
          </p>
        </>
      )}
    </div>
  );
}
