import { BotIcon } from "lucide-react";

import { AgentList } from "@/components/shared/agents/agent-list";
import { EmptyState } from "@/components/shared/empty-state";
import messages from "@/messages/ru.json";

import { loadAgents } from "./controller";

const t = messages.Agents;

/** Список агентов или подсказка, если их ещё нет. */
export async function AgentListSection() {
  const agents = await loadAgents();
  if (agents.length === 0) {
    return <EmptyState icon={BotIcon} title={t.emptyTitle} description={t.emptyDescription} />;
  }
  return <AgentList agents={agents} />;
}
