import { RunModeBadge } from "@/components/shared/ai-services/run-mode-badge";
import { fillTemplate } from "@/lib/fill-template";
import messages from "@/messages/ru.json";
import type { AiServiceResult } from "@/modules/ai-services/types";

const t = messages.AiServices;

/** Ответ сервиса. Весь текст выводится как есть, без HTML. */
export function AiServiceResultText({ result }: { result: AiServiceResult }) {
  const note = result.note ?? (result.mode === "demo" ? t.demoNote : null);
  return (
    <div className="flex flex-col gap-4 text-foreground">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-base font-semibold">{t.result}</h2>
        <RunModeBadge mode={result.mode} />
      </div>
      {note && <p>{note}</p>}
      <p className="font-medium break-words text-heading">{result.summary}</p>
      {result.sections.map((section) => (
        <div key={section.title} className="flex flex-col gap-2">
          <h3 className="font-medium">{section.title}</h3>
          <ul className="flex list-disc flex-col gap-1 pl-5">
            {section.items.map((item) => (
              <li key={item} className="break-words">
                {item}
              </li>
            ))}
          </ul>
        </div>
      ))}
      {result.suggestedTask && (
        <p className="break-words">
          {fillTemplate(t.suggestion, { title: result.suggestedTask.title })}
        </p>
      )}
    </div>
  );
}
