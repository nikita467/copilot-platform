import { ShieldCheckIcon } from "lucide-react";
import Link from "next/link";

import { AgentStatusBadge } from "@/components/shared/agents/agent-status-badge";
import { formatDateTime } from "@/lib/format";
import messages from "@/messages/ru.json";
import type { AgentListItem } from "@/modules/agents/types";

const t = messages.Agents;

/** Сетка карточек агентов. Ссылка — имя агента, за ней страница с историей и паузой. */
export function AgentList({ agents }: { agents: AgentListItem[] }) {
  return (
    <ul aria-label={t.list} className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {agents.map((agent) => (
        <li key={agent.id}>
          <AgentListCard agent={agent} />
        </li>
      ))}
    </ul>
  );
}

function AgentListCard({ agent }: { agent: AgentListItem }) {
  return (
    <article className="flex h-full flex-col gap-4 rounded-xl border bg-card p-6 text-card-foreground">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 className="min-w-0 text-base font-semibold break-words text-heading">
          <Link
            href={`/agents/${agent.id}`}
            className="rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring"
          >
            {agent.name}
          </Link>
        </h2>
        <AgentStatusBadge status={agent.status} />
      </div>
      <p className="text-sm break-words">{agent.role}</p>
      <p className="flex items-start gap-2 text-sm">
        <ShieldCheckIcon aria-hidden className="size-4 shrink-0 translate-y-0.5" />
        {t.permissionsShort}
      </p>
      <dl className="mt-auto grid grid-cols-2 gap-4 border-t pt-4 text-sm">
        <div className="flex flex-col gap-1">
          <dt className="text-xs font-medium text-muted-foreground">{t.lastAction}</dt>
          <dd>
            {agent.lastActionAt === null ? (
              t.noActions
            ) : (
              <time dateTime={agent.lastActionAt.toISOString()}>
                {formatDateTime(agent.lastActionAt)}
              </time>
            )}
          </dd>
        </div>
        <div className="flex flex-col gap-1">
          <dt className="text-xs font-medium text-muted-foreground">{t.actionsLastDay}</dt>
          <dd>{agent.actionsLastDay}</dd>
        </div>
      </dl>
    </article>
  );
}
