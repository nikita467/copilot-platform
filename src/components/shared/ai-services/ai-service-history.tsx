import { RunModeBadge } from "@/components/shared/ai-services/run-mode-badge";
import { UserAvatar } from "@/components/shared/user-avatar/user-avatar";
import { formatDateTime } from "@/lib/format";
import messages from "@/messages/ru.json";
import type { AiServiceRun } from "@/modules/ai-services/types";

const t = messages.AiServices;

const HEADING_ID = "ai-service-history";

/** Запуски из журнала изменений, новые сверху. */
export function AiServiceHistory({ runs }: { runs: AiServiceRun[] }) {
  return (
    <section
      aria-labelledby={HEADING_ID}
      className="flex flex-col gap-4 rounded-xl border bg-card p-6 text-sm text-card-foreground"
    >
      <h2 id={HEADING_ID} className="text-base font-semibold">
        {t.history}
      </h2>
      {runs.length === 0 ? (
        <p>{t.historyEmpty}</p>
      ) : (
        <ol className="flex flex-col divide-y">
          {runs.map((run) => (
            <li
              key={run.id}
              className="flex flex-wrap items-center gap-x-2 gap-y-1 py-3 first:pt-0 last:pb-0"
            >
              {/* Имя написано рядом, поэтому аватар скрыт от скринридера. */}
              <span aria-hidden>
                <UserAvatar name={run.actorName} size="sm" />
              </span>
              <span className="font-medium">{run.actorName}</span>
              <span>{t.historyRun}</span>
              <time dateTime={run.createdAt} className="text-muted-foreground">
                {formatDateTime(new Date(run.createdAt))}
              </time>
              <RunModeBadge mode={run.mode} />
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
