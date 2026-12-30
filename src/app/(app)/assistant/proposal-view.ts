import { fillTemplate } from "@/lib/fill-template";
import { formatDateTime } from "@/lib/format";
import messages from "@/messages/ru.json";
import { can } from "@/modules/auth/permissions";
import type { Proposal, ProposalView } from "@/modules/proposals/types";
import type { AppRole } from "@/modules/users/schema";

/** Почему нет предложений: агент на паузе. Включить его советуем только тому, кто может это сделать. */
export function describePausedAgents(agents: string[], viewerRole: AppRole): string[] {
  const { agentPaused, agentPausedReadOnly } = messages.Assistant;
  const template = can(viewerRole, "agents.manage") ? agentPaused : agentPausedReadOnly;
  return agents.map((agent) => fillTemplate(template, { agent }));
}

/** Предложение для браузера: дату форматирует сервер, а кнопки зависят от роли того, кто смотрит. */
export function toProposalView(
  { decidedAt, ...proposal }: Proposal,
  viewerRole: AppRole,
): ProposalView {
  return {
    ...proposal,
    decidedAtLabel: decidedAt && formatDateTime(decidedAt),
    canDecide: can(viewerRole, "proposals.decide"),
  };
}
