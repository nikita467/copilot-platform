"use server";

import { revalidatePath } from "next/cache";

import { getCurrentActor } from "@/lib/current-member";
import { logActionError } from "@/lib/log-action-error";
import { runAiService } from "@/modules/ai-services/service";

import { describePausedAgents, toProposalView } from "../assistant/proposal-view";
import { parseAiServiceId } from "./query";
import type { RunAiServiceState } from "./run-state";

// Контроллер кнопки «Запустить»: проверяет вход и зовёт сервис. В базу не ходит.

export async function runAiServiceAction(rawId: string): Promise<RunAiServiceState> {
  const id = parseAiServiceId(rawId);
  if (id === null) return { status: "error" };

  try {
    const actor = await getCurrentActor();
    const run = await runAiService(id, actor);
    if (run.outcome === "forbidden") return { status: "forbidden" };
    if (run.outcome === "not_found") return { status: "error" };

    // Счётчик и история вырастут, а у выключенного — обновится статус.
    revalidatePath("/ai-services", "layout");
    if (run.outcome === "disabled") return { status: "disabled", reason: run.reason };
    // Новое предложение видно и на странице команды.
    if (run.proposals.length > 0) revalidatePath("/team");
    return {
      status: "done",
      result: run.result,
      proposals: run.proposals.map((proposal) => toProposalView(proposal, actor.role)),
      proposalsNote: describePausedAgents(run.pausedAgents, actor.role).join(" ") || null,
    };
  } catch (error) {
    logActionError(error);
    return { status: "error" };
  }
}
