import { InboxIcon } from "lucide-react";

import { EmptyState } from "@/components/shared/empty-state";
import { BacklogList } from "@/components/shared/tasks/backlog/backlog-list";
import messages from "@/messages/ru.json";

import { loadBacklog } from "./controller";

const t = messages.Backlog;

/** Вид «Бэклог»: задачи «К выполнению» по RICE. Пусто — подсказка, ошибка — общий error.tsx. */
export async function BacklogSection() {
  const { rows, assignees } = await loadBacklog();

  if (rows.length === 0) {
    return (
      <EmptyState
        icon={InboxIcon}
        title={t.emptyTitle}
        description={assignees ? t.emptyDescription : t.emptyReadOnly}
      />
    );
  }

  return <BacklogList rows={rows} assignees={assignees} />;
}
