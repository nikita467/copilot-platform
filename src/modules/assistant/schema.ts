import { z } from "zod";

import { ASSISTANT_SCENARIOS, type AssistantScenario } from "@/modules/assistant/types";

const assistantRequestSchema = z.object({ scenario: z.enum(ASSISTANT_SCENARIOS) });

/** Тело запроса к ассистенту. null — сценарий неизвестен или тело не того вида. */
export function parseAssistantRequest(body: unknown): { scenario: AssistantScenario } | null {
  const result = assistantRequestSchema.safeParse(body);
  return result.success ? result.data : null;
}
