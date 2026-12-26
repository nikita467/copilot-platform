import { CircleAlertIcon, CircleCheckIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";

const t = messages.Rooms.room.agenda.readiness;

const BADGE =
  "inline-flex h-6 items-center gap-1 rounded-full border px-2 text-xs font-medium whitespace-nowrap";

function Readiness({ ready, yes, no }: { ready: boolean; yes: string; no: string }) {
  const Icon = ready ? CircleCheckIcon : CircleAlertIcon;
  return (
    <li
      className={cn(
        BADGE,
        ready
          ? "border-success/30 bg-success/10 text-success"
          : "border-warning/30 bg-warning/10 text-warning",
      )}
    >
      <Icon aria-hidden className="size-3.5 shrink-0" />
      {ready ? yes : no}
    </li>
  );
}

/**
 * Готова ли задача к работе — для груминга. Чего не хватает, отмечено оранжевым («под риском»).
 * Цвет не единственный признак: иконка и текст разные.
 */
export function ReadinessBadges({
  hasEstimate,
  hasRice,
}: {
  hasEstimate: boolean;
  hasRice: boolean;
}) {
  return (
    <ul aria-label={t.label} className="flex flex-wrap gap-2">
      <Readiness ready={hasEstimate} yes={t.estimate} no={t.noEstimate} />
      <Readiness ready={hasRice} yes={t.rice} no={t.noRice} />
    </ul>
  );
}
