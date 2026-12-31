import { CalendarRangeIcon } from "lucide-react";

import { EmptyState } from "@/components/shared/empty-state";
import { SprintList } from "@/components/shared/sprints/sprint-list";
import { currentUserCan } from "@/lib/current-member";
import messages from "@/messages/ru.json";

import { loadSprints } from "./controller";

const t = messages.Sprints;

/** Спринты по группам или подсказка, если их ещё нет. */
export async function SprintsListSection() {
  const sprints = await loadSprints();
  if (sprints.length === 0) {
    const canManage = await currentUserCan("sprints.manage");
    return (
      <EmptyState
        icon={CalendarRangeIcon}
        title={t.emptyTitle}
        description={canManage ? t.emptyDescription : t.emptyReadOnly}
      />
    );
  }
  return <SprintList sprints={sprints} />;
}
