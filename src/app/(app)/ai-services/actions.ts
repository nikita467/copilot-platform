"use server";

import { revalidatePath } from "next/cache";

import { getCurrentActor } from "@/lib/current-member";
import { logActionError } from "@/lib/log-action-error";
import { runAiService } from "@/modules/ai-services/service";

import { can, type Actor } from "@/modules/auth/permissions";
import {
  toAnomalyKey,
  type AnomalyCaseDraft,
  type AnomalyCaseView,
} from "@/modules/knowledge/anomaly-case";
import { findAnomalyCases } from "@/modules/knowledge/anomaly-case-service";

import { describePausedAgents, toProposalView } from "../assistant/proposal-view";
import { parseAiServiceId } from "./query";
import type { RunAiServiceState } from "./run-state";

/** Заготовку без готового разбора видит только тот, кто может его сохранить. */
async function toCaseViews(
  drafts: AnomalyCaseDraft[],
  role: Actor["role"],
): Promise<AnomalyCaseView[]> {
  const saved = await findAnomalyCases(drafts.map(({ anomaly }) => anomaly));
  return drafts
    .map((draft) => ({ ...draft, entryId: saved.get(toAnomalyKey(draft.anomaly)) ?? null }))
    .filter(({ entryId }) => entryId !== null || can(role, "knowledge.edit"));
}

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
    const { caseDrafts = [], ...result } = run.result;
    return {
      status: "done",
      result,
      cases: await toCaseViews(caseDrafts, actor.role),
      proposals: run.proposals.map((proposal) => toProposalView(proposal, actor.role)),
      proposalsNote: describePausedAgents(run.pausedAgents, actor.role).join(" ") || null,
    };
  } catch (error) {
    logActionError(error);
    return { status: "error" };
  }
}
