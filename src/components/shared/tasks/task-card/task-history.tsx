import { BotIcon } from "lucide-react";

import { HistoryChangeList } from "@/components/shared/tasks/task-card/history-change-list";
import { UserAvatar } from "@/components/shared/user-avatar/user-avatar";
import { formatDateTime } from "@/lib/format";
import messages from "@/messages/ru.json";
import type { TaskHistoryItem } from "@/modules/tasks/task-history";
import { tourBlock } from "@/modules/tour/steps";

const t = messages.TaskCard.history;

const HEADING_ID = "task-history";

/** Кто сделал: человек с аватаром или значок «Ассистент» и человек, который подтвердил. */
function Actor({ item }: { item: TaskHistoryItem }) {
  if (!item.isAssistant) {
    return (
      <span className="flex items-center gap-2 font-medium">
        <span aria-hidden>
          <UserAvatar name={item.actorName} size="sm" />
        </span>
        {item.actorName}
      </span>
    );
  }
  return (
    <span className="flex flex-wrap items-center gap-2">
      {/* Не только цвет: у значка есть иконка и текст. */}
      <span className="inline-flex h-6 items-center gap-1 rounded-full border border-border bg-muted px-2 text-xs font-medium text-foreground">
        <BotIcon aria-hidden className="size-3.5" />
        {t.assistant}
      </span>
      <span className="text-muted-foreground">
        {t.confirmedBy.replace("{name}", item.actorName)}
      </span>
    </span>
  );
}

function HistoryEntry({ item }: { item: TaskHistoryItem }) {
  return (
    <li className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
        <Actor item={item} />
        <span>{t[item.action]}</span>
        <time dateTime={item.createdAt} className="text-muted-foreground">
          {formatDateTime(new Date(item.createdAt))}
        </time>
      </div>
      <HistoryChangeList changes={item.changes} className="pl-8" />
    </li>
  );
}

/** История задачи из журнала изменений, новые события сверху. */
export function TaskHistory({ items }: { items: TaskHistoryItem[] }) {
  return (
    <section
      aria-labelledby={HEADING_ID}
      {...tourBlock("journal")}
      className="flex flex-col gap-4 rounded-xl border bg-card p-6 text-card-foreground"
    >
      <h3 id={HEADING_ID} className="text-base font-semibold">
        {t.title}
      </h3>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t.empty}</p>
      ) : (
        <ol className="flex flex-col divide-y">
          {items.map((item) => (
            <HistoryEntry key={item.id} item={item} />
          ))}
        </ol>
      )}
    </section>
  );
}
