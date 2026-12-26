import { toProposalView } from "@/app/(app)/assistant/proposal-view";
import { findCurrentUser } from "@/lib/current-member";
import { fillTemplate } from "@/lib/fill-template";
import { loginRequired } from "@/lib/login-required";
import messages from "@/messages/ru.json";
import { parseAssistantRequest } from "@/modules/assistant/schema";
import { getAssistant } from "@/modules/assistant/service";
import type { AssistantReply } from "@/modules/assistant/types";
import { can } from "@/modules/auth/permissions";
import { saveSuggestions, type SavedSuggestions } from "@/modules/proposals/service";
import type { AppRole } from "@/modules/users/schema";

// Контроллер ассистента: проверяет запрос схемой Zod и зовёт сервис. В базу не ходит.
// Отдельный адрес, а не server action: позже ответ Claude можно будет отдавать по частям.

/** Карточки для ответа и пометки, почему каких-то карточек нет. */
function describeSaved(saved: SavedSuggestions | "forbidden", role: AppRole) {
  if (saved === "forbidden") {
    return { proposals: [], notes: [messages.Assistant.proposalsForbidden] };
  }
  // Включить агента советуем только тому, кто может это сделать.
  const { agentPaused, agentPausedReadOnly } = messages.Assistant;
  const template = can(role, "agents.manage") ? agentPaused : agentPausedReadOnly;
  const notes = saved.pausedAgents.map((agent) => fillTemplate(template, { agent }));
  return { proposals: saved.proposals, notes };
}

/**
 * POST /api/assistant { scenario } → AssistantReply
 * Ассистент только читает; его предложения сохраняет отдельный сервис, чтобы их можно было решить.
 * Спрашивать могут все роли. Кто не может решать, вместо карточек видит пометку.
 */
export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  const parsed = parseAssistantRequest(body);
  if (parsed === null) {
    return Response.json({ error: messages.Assistant.badRequest }, { status: 400 });
  }

  try {
    const user = await findCurrentUser();
    if (user === null) return loginRequired();
    const context = { now: new Date(), memberId: user.memberId };
    const { suggestions, ...answer } = await getAssistant().answer(parsed.scenario, context);
    const saved = await saveSuggestions(suggestions, {
      memberId: user.memberId,
      role: user.role,
    });
    const { proposals, notes } = describeSaved(saved, user.role);
    const reply: AssistantReply = {
      ...answer,
      note: [answer.note, ...notes].filter(Boolean).join(" ") || undefined,
      proposals: proposals.map((proposal) => toProposalView(proposal, user.role)),
    };
    return Response.json(reply);
  } catch (error) {
    // Подробности — только в лог сервера: в ответе не должно быть устройства базы.
    console.error(error);
    return Response.json({ error: messages.Assistant.errorTitle }, { status: 500 });
  }
}
