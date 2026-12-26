import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";
import type { HistoryChange } from "@/modules/tasks/task-history";

const t = messages.TaskCard.history;

/** «Статус: К выполнению → В работе». Скринридер слышит «было … стало …» вместо стрелки. */
function Change({ change }: { change: HistoryChange }) {
  return (
    <li className="break-words">
      <span className="font-medium">{change.label}:</span> <span className="sr-only">{t.was} </span>
      <span className="text-muted-foreground line-through decoration-1">{change.before}</span>
      <span aria-hidden> → </span>
      <span className="sr-only">, {t.became} </span>
      <span>{change.after}</span>
    </li>
  );
}

type HistoryChangeListProps = { changes: HistoryChange[]; className?: string };

/** Что изменилось в задаче. Общий для истории задачи и истории агента. */
export function HistoryChangeList({ changes, className }: HistoryChangeListProps) {
  if (changes.length === 0) return null;
  return (
    <ul aria-label={t.changeList} className={cn("flex flex-col gap-1 text-sm", className)}>
      {changes.map((change) => (
        <Change key={change.field} change={change} />
      ))}
    </ul>
  );
}
