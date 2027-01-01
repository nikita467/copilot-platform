import messages from "@/messages/ru.json";
import { CASE_FIELDS, type CaseContent } from "@/modules/knowledge/types";

const t = messages.Knowledge.case;

/** Поля разбора по порядку. Незаполненное видно сразу: разбор ещё не закончен. */
export function CaseContentList({ content }: { content: CaseContent }) {
  return (
    <div className="flex max-w-prose flex-col gap-4">
      {CASE_FIELDS.map((field) => (
        <section key={field} className="flex flex-col gap-1">
          <h3 className="font-semibold text-heading">{t.fields[field]}</h3>
          {content[field] === null ? (
            <p className="leading-6 text-muted-foreground">{t.empty}</p>
          ) : (
            <p className="leading-6 break-words whitespace-pre-wrap">{content[field]}</p>
          )}
        </section>
      ))}
    </div>
  );
}
