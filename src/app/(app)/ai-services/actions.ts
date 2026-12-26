"use server";

import { revalidatePath } from "next/cache";

import { getCurrentActor } from "@/lib/current-member";
import { logActionError } from "@/lib/log-action-error";
import { runAiService } from "@/modules/ai-services/service";

import { parseAiServiceId } from "./query";
import type { RunAiServiceState } from "./run-state";

// Контроллер кнопки «Запустить»: проверяет вход и зовёт сервис. В базу не ходит.

export async function runAiServiceAction(rawId: string): Promise<RunAiServiceState> {
  const id = parseAiServiceId(rawId);
  if (id === null) return { status: "error" };

  try {
    const run = await runAiService(id, await getCurrentActor());
    if (run.outcome === "forbidden") return { status: "forbidden" };
    if (run.outcome === "not_found") return { status: "error" };

    // Счётчик и история вырастут, а у выключенного — обновится статус.
    revalidatePath("/ai-services", "layout");
    return run.outcome === "disabled"
      ? { status: "disabled", reason: run.reason }
      : { status: "done", result: run.result };
  } catch (error) {
    logActionError(error);
    return { status: "error" };
  }
}
