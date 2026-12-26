"use server";

import { revalidatePath } from "next/cache";

import { getCurrentActor } from "@/lib/current-member";
import { logActionError } from "@/lib/log-action-error";
import { countLabel } from "@/lib/plural";
import messages from "@/messages/ru.json";
import { runWorkloadCheck } from "@/modules/agents/load-planner";

import type { AgentStatusState } from "../agents/agent-status-state";

// Контроллер кнопки «Проверить нагрузку». Данных из браузера она не принимает, проверять нечего.

const t = messages.Agents.workloadCheck;

export async function runWorkloadCheckAction(): Promise<AgentStatusState> {
  try {
    const result = await runWorkloadCheck(await getCurrentActor());
    if (result.outcome === "forbidden") return { message: messages.Auth.forbidden, isError: true };
    if (result.outcome !== "created") return { message: t[result.outcome], isError: false };

    revalidatePath("/team");
    return { message: countLabel(result.count, t.created), isError: false };
  } catch (error) {
    logActionError(error);
    return { message: t.error, isError: true };
  }
}
