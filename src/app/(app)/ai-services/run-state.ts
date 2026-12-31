import type { AiServiceResult } from "@/modules/ai-services/types";
import type { ProposalView } from "@/modules/proposals/types";

/** Ответ сервера кнопке «Запустить». */
export type RunAiServiceState =
  | {
      status: "done";
      result: AiServiceResult;
      proposals: ProposalView[];
      /** Агент на паузе, поэтому его предложений нет. */
      proposalsNote: string | null;
    }
  | { status: "disabled"; reason: string }
  /** У роли нет права запускать. */
  | { status: "forbidden" }
  | { status: "error" };
