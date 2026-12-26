import type { ProposalView } from "@/modules/proposals/types";
import type { RiceImpact } from "@/modules/tasks/task-limits";

/**
 * Что умеет ассистент и как выглядит его ответ.
 * Файл нарочно без импортов базы: его используют компоненты в браузере.
 */
export const ASSISTANT_SCENARIOS = [
  "overdue",
  "overload",
  "conversion_drop",
  "priorities",
  "weekly_report",
] as const;
export type AssistantScenario = (typeof ASSISTANT_SCENARIOS)[number];

export type TaskRef = { id: string; title: string };

export type AnswerItem = {
  /** Заголовок пункта. Если совпадает с названием задачи, на экране он сам станет ссылкой. */
  title: string;
  detail?: string;
  task?: TaskRef;
};

export type AnswerSection = {
  title: string;
  /** Порядок пунктов важен: список с номерами. */
  ordered?: boolean;
  items: AnswerItem[];
};

/**
 * Предложение ассистента. Это только данные: сохраняет и выполняет их модуль proposals,
 * и только после подтверждения человека.
 */
export type AssistantSuggestion = {
  title: string;
  reason: string;
  task: TaskRef;
} & (
  | { kind: "reassign_task"; fromMemberId: string; toMemberId: string }
  /** Влияние в RICE: было и станет. */
  | { kind: "raise_priority"; fromImpact: RiceImpact; toImpact: RiceImpact }
);

export type AssistantAnswer = {
  /** demo — ответ собран по заготовке, без ИИ. Панель показывает это человеку. */
  mode: "demo";
  /** Короткий вывод. Всегда идёт первым. */
  summary: string;
  sections: AnswerSection[];
  suggestions: AssistantSuggestion[];
  /** Важная оговорка к ответу. */
  note?: string;
};

/** Ответ, который видит экран: предложения уже сохранены, у них есть id и статус. */
export type AssistantReply = Omit<AssistantAnswer, "suggestions"> & { proposals: ProposalView[] };
