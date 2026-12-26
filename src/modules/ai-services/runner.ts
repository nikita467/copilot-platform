import { demoRunner } from "@/modules/ai-services/demo-runner";
import type { AiServiceKey, AiServiceResult } from "@/modules/ai-services/types";

export type AiServiceRunInput = {
  key: AiServiceKey;
  now: Date;
  /** Кто запустил. Права уже проверил сервис. */
  memberId: string;
};

/**
 * Единый способ запустить любой AI-сервис. Экран и контроллер знают только его результат,
 * поэтому заготовку можно заменить настоящим Claude, не переделывая их.
 * Запуск только читает данные и возвращает ответ: менять проект ему нельзя (ADR 0006).
 */
export interface AiServiceRunner {
  run(input: AiServiceRunInput): Promise<AiServiceResult>;
}

/** Кто выполняет запуски сейчас. Claude подключим здесь. */
export function getAiServiceRunner(): AiServiceRunner {
  return demoRunner;
}
