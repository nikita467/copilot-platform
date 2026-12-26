import type { agents } from "@/modules/agents/schema";

export type NewAgent = typeof agents.$inferInsert;

const agent = (n: number) => `f0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

export const AGENT_IDS = { analyst: agent(1), planner: agent(2), reporter: agent(3) } as const;

/** Демо-агенты «Кварты». Что они уже сделали — в demo-events.ts. */
export const DEMO_AGENTS: (NewAgent & { id: string })[] = [
  {
    id: AGENT_IDS.analyst,
    key: "metrics_analyst",
    name: "Аналитик метрик",
    role: "Следит за метриками продукта и ищет причины падений",
    capabilities: [
      "Замечает падение конверсии по шагам",
      "Связывает падение с недавними изменениями в задачах",
      "Предлагает завести задачу на исправление",
    ],
  },
  {
    id: AGENT_IDS.planner,
    key: "load_planner",
    name: "Планировщик нагрузки",
    role: "Следит, чтобы никто в команде не был перегружен",
    capabilities: [
      "Считает загрузку каждого участника",
      "Находит перегруз выше 100%",
      "Предлагает передать задачу тому, у кого есть время",
    ],
  },
  {
    id: AGENT_IDS.reporter,
    key: "report_writer",
    name: "Составитель отчётов",
    role: "Собирает отчёты о работе команды",
    capabilities: [
      "Собирает итоги недели по журналу изменений",
      "Отмечает просроченные задачи и перегруз",
      "Предлагает завести задачу на подробный отчёт",
    ],
  },
];
