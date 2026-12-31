import type { NewAiServiceRow } from "@/modules/ai-services/schema";
import { MEMBER_IDS } from "@/seed/demo-data";
import type { DemoAuditEvent } from "@/seed/demo-events";

const service = (n: number) => `a1000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

export const AI_SERVICE_IDS = {
  summary: service(1),
  risks: service(2),
  report: service(3),
  feedback: service(4),
  anomaly: service(5),
} as const;

/** Демо-сервисы «Кварты». Их запуски — ниже, в DEMO_SERVICE_RUNS. */
export const DEMO_AI_SERVICES: (NewAiServiceRow & { id: string })[] = [
  {
    id: AI_SERVICE_IDS.summary,
    key: "discussion_summary",
    name: "Краткое резюме обсуждения",
    description:
      "Превращает длинную переписку в короткий итог: что решили и что осталось открытым.",
    category: "text",
    inputDescription: "Обсуждение команды",
    outputDescription: "Решения и открытые вопросы",
    examples: [
      "Догнать обсуждение, которое пропустили",
      "Отправить итоги тем, кого не было на встрече",
    ],
    status: "enabled",
  },
  {
    id: AI_SERVICE_IDS.risks,
    key: "release_risks",
    name: "Оценка рисков релиза",
    description: "Показывает, что может помешать выпустить релиз вовремя, и что с этим сделать.",
    category: "analytics",
    inputDescription: "Задачи, сроки и загрузка команды",
    outputDescription: "Список рисков и следующие шаги",
    examples: ["Подготовиться к встрече о готовности релиза", "Решить, что перенести в следующий"],
    status: "enabled",
  },
  {
    id: AI_SERVICE_IDS.report,
    key: "weekly_report_draft",
    name: "Черновик отчёта за неделю",
    description: "Собирает черновик недельного отчёта, который останется проверить и отправить.",
    category: "text",
    inputDescription: "Журнал изменений и задачи за неделю",
    outputDescription: "Черновик: сделано, в работе, планы",
    examples: ["Отчитаться перед руководителем", "Начать недельную встречу с общей картины"],
    status: "enabled",
  },
  {
    id: AI_SERVICE_IDS.feedback,
    key: "feedback_clustering",
    name: "Группировка отзывов",
    description: "Раскладывает отзывы пользователей по темам и показывает самые частые.",
    category: "research",
    inputDescription: "Отзывы пользователей",
    outputDescription: "Темы и число отзывов в каждой",
    examples: ["Найти, на что жалуются чаще всего", "Выбрать тему для интервью"],
    status: "disabled",
    disabledReason: "Источник отзывов ещё не подключён.",
  },
  {
    id: AI_SERVICE_IDS.anomaly,
    key: "anomaly_explanation",
    name: "Объяснение аномалии",
    description:
      "Показывает, на каком шаге теряются люди, если метрика стала заметно хуже обычного, и какие задачи могут быть с этим связаны.",
    category: "analytics",
    inputDescription: "Метрики продуктов по дням, задачи и загрузка команды",
    outputDescription: "Шаг с потерей, гипотезы и предложение, которое решает человек",
    examples: ["Разобраться, почему упала конверсия", "Решить, что проверить первым"],
    status: "enabled",
  },
];

/** Номера продолжают нумерацию DEMO_EVENTS: таблица у них одна. */
const run = (
  n: number,
  hoursAgo: number,
  entityId: string,
  actorMemberId: string,
): DemoAuditEvent => ({
  id: `c0000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
  hoursAgo,
  actorType: "human",
  actorMemberId,
  action: "run",
  entityType: "ai_service",
  entityId,
  before: null,
  after: { mode: "demo" },
});

/** Прошлые запуски: чтобы история и счётчик сразу были не пустыми. */
export const DEMO_SERVICE_RUNS: DemoAuditEvent[] = [
  run(101, 70, AI_SERVICE_IDS.report, MEMBER_IDS.nikita),
  run(102, 30, AI_SERVICE_IDS.summary, MEMBER_IDS.alina),
  run(103, 7, AI_SERVICE_IDS.summary, MEMBER_IDS.maria),
];
