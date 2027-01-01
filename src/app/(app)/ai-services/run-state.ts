import type { AiServiceResult } from "@/modules/ai-services/types";
import type { AnomalyCaseView } from "@/modules/knowledge/anomaly-case";
import type { ProposalView } from "@/modules/proposals/types";

/** Ответ сервера кнопке «Запустить». */
export type RunAiServiceState =
  | {
      status: "done";
      result: AiServiceResult;
      proposals: ProposalView[];
      /** Агент на паузе, поэтому его предложений нет. */
      proposalsNote: string | null;
      /** Разборы аномалий: готовый или заготовка для формы. */
      cases: AnomalyCaseView[];
    }
  | { status: "disabled"; reason: string }
  /** У роли нет права запускать. */
  | { status: "forbidden" }
  | { status: "error" };
