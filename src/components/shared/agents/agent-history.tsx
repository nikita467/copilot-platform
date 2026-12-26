import Link from "next/link";
import type { ReactNode } from "react";

import { HistoryChangeList } from "@/components/shared/tasks/task-card/history-change-list";
import { UserAvatar } from "@/components/shared/user-avatar/user-avatar";
import { fillTemplate } from "@/lib/fill-template";
import { formatDateTime } from "@/lib/format";
import messages from "@/messages/ru.json";
import type {
  AgentActionItem,
  AgentHistoryItem,
  AgentStatusItem,
} from "@/modules/agents/agent-history";
import type { AgentHistoryFilter } from "@/modules/agents/types";

const t = messages.Agents.history;

const HEADING_ID = "agent-history";

function EventTime({ iso }: { iso: string }) {
  return (
    <time dateTime={iso} className="text-muted-foreground">
      {formatDateTime(new Date(iso))}
    </time>
  );
}

/** Что сделал агент: задача, «было → стало» и человек, который это подтвердил. */
function ActionEntry({ item }: { item: AgentActionItem }) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-medium">{t.actions[item.action]}</span>
        {item.task === null ? (
          <span>{t.deletedTask}</span>
        ) : (
          <Link
            href={`/tasks/${item.task.id}`}
            className="rounded-sm font-medium break-words text-heading underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring"
          >
            {item.task.title}
          </Link>
        )}
        <EventTime iso={item.createdAt} />
      </div>
      <HistoryChangeList changes={item.changes} />
      <p className="text-muted-foreground">
        {fillTemplate(t.confirmedBy, { name: item.actorName })}
      </p>
    </>
  );
}

function StatusEntry({ item }: { item: AgentStatusItem }) {
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className="flex items-center gap-2 font-medium">
        {/* Имя написано рядом, поэтому аватар скрыт от скринридера. */}
        <span aria-hidden>
          <UserAvatar name={item.actorName} size="sm" />
        </span>
        {item.actorName}
      </span>
      <span>{t.statusChanges[item.status]}</span>
      <EventTime iso={item.createdAt} />
    </div>
  );
}

type AgentHistoryProps = {
  items: AgentHistoryItem[];
  filter: AgentHistoryFilter;
  /** Переключатель видов. */
  filterSwitcher: ReactNode;
};

/** История агента из журнала изменений, новые события сверху. */
export function AgentHistory({ items, filter, filterSwitcher }: AgentHistoryProps) {
  return (
    <section
      aria-labelledby={HEADING_ID}
      className="flex flex-col gap-4 rounded-xl border bg-card p-6 text-card-foreground"
    >
      <h3 id={HEADING_ID} className="text-base font-semibold">
        {t.title}
      </h3>
      {filterSwitcher}
      {items.length === 0 ? (
        <p className="text-sm">{t.empty[filter]}</p>
      ) : (
        <ol className="flex flex-col divide-y">
          {items.map((item) => (
            <li key={item.id} className="flex flex-col gap-2 py-4 text-sm first:pt-0 last:pb-0">
              {item.kind === "action" ? <ActionEntry item={item} /> : <StatusEntry item={item} />}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
