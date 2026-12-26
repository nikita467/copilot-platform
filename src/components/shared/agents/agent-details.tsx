import type { ReactNode } from "react";

import { AgentStatusBadge } from "@/components/shared/agents/agent-status-badge";
import messages from "@/messages/ru.json";
import type { Agent } from "@/modules/agents/types";

const t = messages.Agents;

const TITLE_ID = "agent-title";

function TextList({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-base font-semibold">{title}</h3>
      <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
        {items.map((item) => (
          <li key={item} className="break-words">
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

type AgentDetailsProps = {
  agent: Agent;
  /** Кнопка паузы или объяснение, почему её нет. */
  actions: ReactNode;
  /** Ссылка на то, что агент делает: видна всем ролям. */
  link?: ReactNode;
};

/** Имя, роль, что умеет и права. */
export function AgentDetails({ agent, actions, link }: AgentDetailsProps) {
  return (
    <section
      aria-labelledby={TITLE_ID}
      className="flex flex-col gap-6 rounded-xl border bg-card p-6 text-card-foreground"
    >
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {/* h2: h1 страницы — название раздела «Агенты» в шапке. */}
          <h2 id={TITLE_ID} className="min-w-0 text-xl font-semibold break-words">
            {agent.name}
          </h2>
          <AgentStatusBadge status={agent.status} />
        </div>
        <p className="text-sm break-words">{agent.role}</p>
      </div>
      {link}
      {actions}
      <div className="grid gap-6 md:grid-cols-2">
        <TextList title={t.capabilities} items={agent.capabilities} />
        <TextList title={t.permissions} items={t.permissionList} />
      </div>
    </section>
  );
}
