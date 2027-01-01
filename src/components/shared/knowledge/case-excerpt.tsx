import messages from "@/messages/ru.json";
import { CASE_FIELDS, type CaseExcerpt } from "@/modules/knowledge/types";

const t = messages.Knowledge.case;

/** Три поля разбора в списке, каждое в одну строку. Что не поместилось, скрыто многоточием. */
export function CaseExcerptLines({ excerpt }: { excerpt: CaseExcerpt }) {
  return (
    <dl className="flex flex-col gap-1">
      {CASE_FIELDS.map((field) => (
        <div key={field} className="flex gap-1">
          <dt className="shrink-0 text-muted-foreground">{t.fields[field]}:</dt>
          {excerpt[field] === null ? (
            <dd className="truncate text-muted-foreground">{t.empty}</dd>
          ) : (
            <dd className="truncate">{excerpt[field]}</dd>
          )}
        </div>
      ))}
    </dl>
  );
}
