/**
 * AI-сервисы. Из этих списков строятся enum в schema.ts.
 * Файл нарочно без импортов базы: его используют компоненты в браузере.
 */

import type { AnomalyCaseDraft } from "@/modules/knowledge/anomaly-case";

/** Постоянное имя сервиса для кода: по нему выбирается, что выполнять. */
export const AI_SERVICE_KEYS = [
  "discussion_summary",
  "release_risks",
  "weekly_report_draft",
  "feedback_clustering",
  "anomaly_explanation",
] as const;
export type AiServiceKey = (typeof AI_SERVICE_KEYS)[number];

export const AI_SERVICE_CATEGORIES = ["text", "analytics", "research"] as const;
export type AiServiceCategory = (typeof AI_SERVICE_CATEGORIES)[number];

export const AI_SERVICE_STATUSES = ["enabled", "disabled"] as const;
export type AiServiceStatus = (typeof AI_SERVICE_STATUSES)[number];

/** demo — готовая заготовка или расчёт по правилам, без ИИ; live — настоящий ответ модели. */
export const AI_RUN_MODES = ["demo", "live"] as const;
export type AiRunMode = (typeof AI_RUN_MODES)[number];

/**
 * Результат запуска. Только обычный текст, без HTML: ответ модели недоверенный.
 * Это данные для показа, сами они ничего не меняют.
 */
export type AiServiceResult = {
  mode: AiRunMode;
  /** Короткий вывод. Всегда идёт первым. */
  summary: string;
  sections: { title: string; items: string[] }[];
  /** Задача, которую сервис предлагает завести. Создаст её только человек, через обычную форму. */
  suggestedTask?: { title: string };
  /** Заготовки разборов: по одной на аномалию. */
  caseDrafts?: AnomalyCaseDraft[];
  /** Откуда взят ответ, если это не готовый пример. */
  note?: string;
};

export type AiService = {
  id: string;
  key: AiServiceKey;
  name: string;
  description: string;
  category: AiServiceCategory;
  inputDescription: string;
  outputDescription: string;
  examples: string[];
  status: AiServiceStatus;
  /** Почему выключен. У включённого — null. */
  disabledReason: string | null;
};

/** Удачные запуски сервиса по журналу. */
export type AiServiceUsage = { runs: number; lastRunAt: Date | null };

export type AiServiceListItem = AiService & AiServiceUsage;

/** Строка истории: кто, когда и в каком режиме запустил. Текст результата не хранится. */
export type AiServiceRun = { id: string; actorName: string; createdAt: string; mode: AiRunMode };

export type AiServiceCard = AiServiceListItem & {
  history: AiServiceRun[];
  /** Пример входных данных, если его стоит показать на странице. */
  sampleInput: string[] | null;
};
