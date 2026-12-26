import Link from "next/link";

import { AiServiceStatusBadge } from "@/components/shared/ai-services/ai-service-status-badge";
import { Fact } from "@/components/shared/ai-services/fact";
import { formatNumber } from "@/lib/format";
import messages from "@/messages/ru.json";
import type { AiServiceListItem } from "@/modules/ai-services/types";

const t = messages.AiServices;

/** Сетка карточек. Ссылка — название сервиса, за ней страница с запуском и историей. */
export function AiServiceList({ services }: { services: AiServiceListItem[] }) {
  return (
    <ul aria-label={t.list} className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {services.map((service) => (
        <li key={service.id}>
          <ServiceCard service={service} />
        </li>
      ))}
    </ul>
  );
}

function ServiceCard({ service }: { service: AiServiceListItem }) {
  return (
    <article className="flex h-full flex-col gap-4 rounded-xl border bg-card p-6 text-sm text-card-foreground">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 className="min-w-0 text-base font-semibold break-words text-heading">
          <Link
            href={`/ai-services/${service.id}`}
            className="rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring"
          >
            {service.name}
          </Link>
        </h2>
        <AiServiceStatusBadge status={service.status} />
      </div>
      <p className="text-muted-foreground">{t.categories[service.category]}</p>
      <p className="break-words">{service.description}</p>
      {service.disabledReason && <p className="font-medium">{service.disabledReason}</p>}
      <dl className="mt-auto flex flex-col gap-3 border-t pt-4">
        <Fact label={t.input}>{service.inputDescription}</Fact>
        <Fact label={t.output}>{service.outputDescription}</Fact>
        <Fact label={t.runs}>{formatNumber(service.runs)}</Fact>
      </dl>
    </article>
  );
}
