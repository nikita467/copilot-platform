import { demoRunner } from "@/modules/ai-services/demo-runner";
import type { AiServiceKey, AiServiceResult } from "@/modules/ai-services/types";
import type { AssistantSuggestion } from "@/modules/assistant/types";

export type AiServiceRunInput = {
  key: AiServiceKey;
  now: Date;
  /** Кто запустил. Права уже проверил сервис. */
  memberId: string;
};

/** Ответ и предложения. Предложения — только данные: сохраняет их сервис, а решает человек. */
export type AiServiceOutput = AiServiceResult & { suggestions?: AssistantSuggestion[] };

/**
 * Единый способ запустить любой AI-сервис. Экран и контроллер знают только его результат,
 * поэтому заготовку можно заменить настоящим Claude, не переделывая их.
 * Запуск только читает данные и возвращает ответ: менять проект ему нельзя (ADR 0006).
 */
export interface AiServiceRunner {
  run(input: AiServiceRunInput): Promise<AiServiceOutput>;
}

/** Кто выполняет запуски сейчас. Claude подключим здесь. */
export function getAiServiceRunner(): AiServiceRunner {
  return demoRunner;
}
