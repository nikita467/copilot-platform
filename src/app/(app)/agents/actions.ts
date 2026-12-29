"use server";

import { revalidatePath } from "next/cache";

import { getCurrentActor } from "@/lib/current-member";
import { fillTemplate } from "@/lib/fill-template";
import { logActionError } from "@/lib/log-action-error";
import messages from "@/messages/ru.json";
import { runMetricsCheck } from "@/modules/agents/metrics-analyst";
import { setAgentStatus } from "@/modules/agents/service";
import { describeAnomaly } from "@/modules/metrics/describe-anomaly";

import type { AgentStatusState } from "./agent-status-state";
import { parseAgentId, parseAgentStatus } from "./query";

// Контроллер кнопок «Поставить на паузу / Включить» и «Проверить метрики»: проверяет вход и зовёт сервис.

const t = messages.Agents;

export async function setAgentStatusAction(
  rawId: string,
  _previous: AgentStatusState,
  formData: FormData,
): Promise<AgentStatusState> {
  const id = parseAgentId(rawId);
  const status = parseAgentStatus(formData.get("status"));
  if (id === null) return { message: t.notFoundTitle, isError: true };
  if (status === null) return { message: t.saveError, isError: true };

  try {
    const result = await setAgentStatus(id, status, await getCurrentActor());
    if ("forbidden" in result) return { message: messages.Auth.forbidden, isError: true };
    if (!result.success) return { message: t.notFoundTitle, isError: true };
  } catch (error) {
    logActionError(error);
    return { message: t.saveError, isError: true };
  }

  revalidatePath("/", "layout");
  return { message: t.statusSaved[status], isError: false };
}

/** Кнопка «Проверить метрики» на странице «Аналитика метрик». */
export async function runMetricsCheckAction(): Promise<AgentStatusState> {
  const text = t.metricsCheck;
  try {
    const result = await runMetricsCheck(new Date(), await getCurrentActor());
    if (result.outcome === "forbidden") return { message: messages.Auth.forbidden, isError: true };
    if (result.outcome === "paused") return { message: text.paused, isError: false };
    if (result.outcome === "no_data") return { message: text.noData, isError: false };
    if (result.outcome === "no_anomaly") return { message: text.noAnomaly, isError: false };

    // Новое уведомление должно сразу появиться в колокольчике: он лежит в общем layout.
    if (result.isNew) revalidatePath("/", "layout");
    const template = result.isNew ? text.created : text.alreadyReported;
    return {
      message: fillTemplate(template, {
        anomalies: result.anomalies.map(describeAnomaly).join("; "),
      }),
      isError: false,
    };
  } catch (error) {
    logActionError(error);
    return { message: text.error, isError: true };
  }
}
