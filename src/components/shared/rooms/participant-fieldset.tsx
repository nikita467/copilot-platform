import { fillTemplate } from "@/lib/fill-template";
import messages from "@/messages/ru.json";
import type { RoomMember } from "@/modules/rooms/types";

const t = messages.Rooms.form;

export const PARTICIPANTS_ERROR_ID = "room-participants-error";
const HINT_ID = "room-participants-hint";

const CHECKBOX =
  "size-4 shrink-0 rounded-sm accent-primary outline-none focus-visible:ring-3 focus-visible:ring-ring disabled:opacity-70";

type ParticipantFieldsetProps = {
  members: RoomMember[];
  currentMemberId: string;
  selected: string[];
  error?: string;
};

/**
 * Флажки участников. Ведущий (текущий человек) отмечен и выключен: он в комнате всегда,
 * а сервер добавляет его сам. Ошибка и подсказка связаны со всей группой.
 */
export function ParticipantFieldset({
  members,
  currentMemberId,
  selected,
  error,
}: ParticipantFieldsetProps) {
  const others = members.filter(({ id }) => id !== currentMemberId);
  const me = members.find(({ id }) => id === currentMemberId);
  const describedBy = [error ? PARTICIPANTS_ERROR_ID : null, HINT_ID].filter(Boolean).join(" ");

  return (
    <fieldset
      aria-describedby={describedBy}
      aria-invalid={error ? true : undefined}
      className="flex flex-col gap-2"
    >
      <legend className="mb-2 text-sm font-medium">{t.fields.participants}</legend>
      <p id={HINT_ID} className="text-xs text-muted-foreground">
        {t.participantsHint}
      </p>
      <ul className="flex flex-col gap-2">
        {me && (
          <li>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked disabled readOnly className={CHECKBOX} />
              {fillTemplate(t.you, { name: me.name })}
            </label>
          </li>
        )}
        {others.map((member) => (
          <li key={member.id}>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="participantIds"
                value={member.id}
                defaultChecked={selected.includes(member.id)}
                className={CHECKBOX}
              />
              {member.name}
            </label>
          </li>
        ))}
      </ul>
      {others.length === 0 && <p className="text-sm text-muted-foreground">{t.emptyTeam}</p>}
      {error && (
        <p id={PARTICIPANTS_ERROR_ID} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </fieldset>
  );
}
