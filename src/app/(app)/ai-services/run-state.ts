import type { AiServiceResult } from "@/modules/ai-services/types";

/** Ответ сервера кнопке «Запустить». */
export type RunAiServiceState =
  | { status: "done"; result: AiServiceResult }
  | { status: "disabled"; reason: string }
  /** У роли нет права запускать. */
  | { status: "forbidden" }
  | { status: "error" };
