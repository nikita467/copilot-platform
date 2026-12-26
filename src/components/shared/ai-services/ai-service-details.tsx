import { AiServiceStatusBadge } from "@/components/shared/ai-services/ai-service-status-badge";
import { Fact } from "@/components/shared/ai-services/fact";
import { formatDateTime, formatNumber } from "@/lib/format";
import messages from "@/messages/ru.json";
import type { AiServiceCard } from "@/modules/ai-services/types";

const t = messages.AiServices;

const TITLE_ID = "ai-service-title";

/** Описание сервиса: вход, выход, примеры и счётчик запусков. */
export function AiServiceDetails({ service }: { service: AiServiceCard }) {
  return (
    <section
      aria-labelledby={TITLE_ID}
      className="flex flex-col gap-6 rounded-xl border bg-card p-6 text-sm text-card-foreground"
    >
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {/* h2: h1 страницы — название раздела «AI-сервисы» в шапке. */}
          <h2 id={TITLE_ID} className="min-w-0 text-xl font-semibold break-words">
            {service.name}
          </h2>
          <AiServiceStatusBadge status={service.status} />
        </div>
        <p className="text-muted-foreground">{t.categories[service.category]}</p>
        <p className="break-words">{service.description}</p>
      </div>
      <dl className="grid gap-4 sm:grid-cols-2">
        <Fact label={t.input}>{service.inputDescription}</Fact>
        <Fact label={t.output}>{service.outputDescription}</Fact>
        <Fact label={t.runs}>{formatNumber(service.runs)}</Fact>
        <Fact label={t.lastRun}>
          {service.lastRunAt === null ? (
            t.noRuns
          ) : (
            <time dateTime={service.lastRunAt.toISOString()}>
              {formatDateTime(service.lastRunAt)}
            </time>
          )}
        </Fact>
      </dl>
      <div className="flex flex-col gap-2">
        <h3 className="text-base font-semibold">{t.examples}</h3>
        <ul className="flex list-disc flex-col gap-1 pl-5">
          {service.examples.map((example) => (
            <li key={example} className="break-words">
              {example}
            </li>
          ))}
        </ul>
      </div>
      {service.sampleInput && (
        <div className="flex flex-col gap-2">
          <h3 className="text-base font-semibold">{t.sampleInput}</h3>
          <ul className="flex flex-col gap-2 border-l-2 pl-4">
            {service.sampleInput.map((line) => (
              <li key={line} className="break-words">
                {line}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
