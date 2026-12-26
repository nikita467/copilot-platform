import messages from "@/messages/ru.json";
import type { CreateTaskFormValues } from "@/modules/tasks/create-task-schema";
import type { AssigneeOption } from "@/modules/tasks/service";
import type { BacklogItem } from "@/modules/tasks/types";

import { BacklogRow } from "./backlog-row";

const t = messages.Backlog;

const HEADING_ID = "backlog-heading";

type BacklogListProps = {
  rows: { item: BacklogItem; formValues: CreateTaskFormValues }[];
  /** null — роль не может менять задачи: кнопок «Изменить RICE» нет. */
  assignees: AssigneeOption[] | null;
};

/**
 * Бэклог — нумерованный список (<ol>): скринридер скажет «список, 8 элементов»
 * и место каждой задачи в очереди. Порядок считает сервер при каждом запросе.
 */
export function BacklogList({ rows, assignees }: BacklogListProps) {
  return (
    <section aria-labelledby={HEADING_ID} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id={HEADING_ID} className="text-lg font-semibold">
          {t.title}
        </h2>
        <p className="text-sm text-muted-foreground">{t.description}</p>
      </div>
      {/* role="list": без маркеров Safari с VoiceOver перестаёт считать <ol> списком. */}
      <ol role="list" aria-labelledby={HEADING_ID} className="flex flex-col gap-3">
        {rows.map(({ item, formValues }) => (
          <li key={item.id}>
            <BacklogRow item={item} formValues={formValues} assignees={assignees} />
          </li>
        ))}
      </ol>
    </section>
  );
}
