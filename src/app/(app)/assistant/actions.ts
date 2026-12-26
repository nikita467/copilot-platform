"use server";

import { revalidatePath } from "next/cache";

import { getCurrentActor } from "@/lib/current-member";
import { logActionError } from "@/lib/log-action-error";
import messages from "@/messages/ru.json";
import { parseProposalDecision } from "@/modules/proposals/request-schema";
import { confirmProposal, rejectProposal } from "@/modules/proposals/service";
import type { ProposalDecision, ProposalView } from "@/modules/proposals/types";

import { toProposalView } from "./proposal-view";

// Контроллер кнопок «Подтвердить» и «Отклонить»: проверяет вход и зовёт сервис. В базу не ходит.

const t = messages.Assistant.proposal;

export type DecideProposalResult =
  { success: true; proposal: ProposalView } | { success: false; message: string };

export async function decideProposalAction(
  id: string,
  decision: ProposalDecision,
): Promise<DecideProposalResult> {
  const input = parseProposalDecision({ id, decision });
  if (input === null) return { success: false, message: t.notFound };

  try {
    const decide = input.decision === "confirm" ? confirmProposal : rejectProposal;
    const actor = await getCurrentActor();
    const proposal = await decide(input.id, actor);
    if (proposal === "forbidden") return { success: false, message: messages.Auth.forbidden };
    if (proposal === null) return { success: false, message: t.notFound };

    // За панелью открыта задача, доска или бэклог — у задачи мог смениться исполнитель.
    revalidatePath("/", "layout");
    return { success: true, proposal: toProposalView(proposal, actor.role) };
  } catch (error) {
    logActionError(error);
    return { success: false, message: t.saveError };
  }
}
