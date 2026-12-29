import { createDemoAssistant } from "@/modules/assistant/demo-assistant";
import type { AssistantAnswer, AssistantScenario } from "@/modules/assistant/types";
import { listAuditEventsSince } from "@/modules/audit/service";
import { getConversionTrend } from "@/modules/metrics/service";
import { getBacklog, getTaskList } from "@/modules/tasks/service";
import { getTeamLoad } from "@/modules/team/service";

export type AssistantContext = {
  now: Date;
  /** Кто спрашивает. Ассистент только читает, поэтому спрашивать могут все роли (ADR 0012). */
  memberId: string;
};

/**
 * Ассистент, каким его видит остальное приложение. Экран и контроллер знают только это,
 * поэтому заготовки можно заменить настоящим Claude, не переделывая их.
 */
export interface Assistant {
  answer(scenario: AssistantScenario, context: AssistantContext): Promise<AssistantAnswer>;
}

/**
 * Всё, что ассистенту можно вызвать. Здесь только чтение: функций, которые меняют данные,
 * в этом наборе нет и быть не должно. Изменения выполняет человек после подтверждения.
 */
export type AssistantReaders = {
  getTaskList: typeof getTaskList;
  getBacklog: typeof getBacklog;
  getTeamLoad: typeof getTeamLoad;
  listAuditEventsSince: typeof listAuditEventsSince;
  getConversionTrend: typeof getConversionTrend;
};

/** Какой ассистент отвечает сейчас. Claude подключим здесь. */
export function getAssistant(): Assistant {
  return createDemoAssistant({
    getTaskList,
    getBacklog,
    getTeamLoad,
    listAuditEventsSince,
    getConversionTrend,
  });
}
