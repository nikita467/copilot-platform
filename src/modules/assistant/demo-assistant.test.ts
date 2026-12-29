import { describe, expect, it } from "vitest";

import { createDemoAssistant } from "@/modules/assistant/demo-assistant";
import type { AssistantReaders } from "@/modules/assistant/service";
import {
  ASSISTANT_SCENARIOS,
  type AssistantAnswer,
  type AssistantScenario,
} from "@/modules/assistant/types";
import type { AuditEvent } from "@/modules/audit/types";
import type { MetricCheck } from "@/modules/metrics/types";
import { buildBacklog } from "@/modules/tasks/backlog";
import type { Task } from "@/modules/tasks/schema";
import { toTaskListItem } from "@/modules/tasks/task-list";
import { getBusyHours, getLoadPercent } from "@/modules/team/load";
import { DEMO_TEAM, demoTaskId, MEMBER_IDS } from "@/seed/demo-data";
import { buildEventRows, buildTaskRows } from "@/seed/seed";

// Данные — как в seed, но без базы: читатели собраны из тех же чистых функций, что и сервисы.

const NOW = new Date(2026, 11, 15, 12, 0);
const TODAY = "2026-12-15";

type Patch = Partial<
  Pick<
    Task,
    "assigneeId" | "estimateHours" | "status" | "title" | "dueDate" | "riceReach" | "riceImpact"
  >
>;

const nameOf = (id: string | null) =>
  DEMO_TEAM.find((member) => member.id === id)?.fullName ?? null;

/** Ассистент над демо-проектом; `patches` меняет отдельные задачи по их номеру. */
function setup(
  patches: Record<number, Patch> = {},
  extraEvents: Partial<AuditEvent>[] = [],
  conversion: Partial<MetricCheck> | null = {},
) {
  const byId = new Map(Object.entries(patches).map(([n, patch]) => [demoTaskId(Number(n)), patch]));
  const rows = buildTaskRows(TODAY).map((row) => {
    const task = { ...row, ...byId.get(row.id ?? "") } as Task;
    return { ...task, assigneeName: nameOf(task.assigneeId) };
  });
  const events = [...buildEventRows(NOW), ...extraEvents] as AuditEvent[];
  const readers: AssistantReaders = {
    getTaskList: async ({ today }) => ({
      items: rows.map((row) => toTaskListItem(row, today)),
      total: rows.length,
    }),
    getBacklog: async () => buildBacklog(rows),
    getTeamLoad: async () =>
      DEMO_TEAM.map(({ id, fullName, weeklyCapacityHours }) => {
        const busyHours = getBusyHours(rows.filter((row) => row.assigneeId === id));
        const percent = getLoadPercent(busyHours, weeklyCapacityHours);
        return { id, fullName, busyHours, capacityHours: weeklyCapacityHours, percent };
      }),
    getMetricChecks: async () =>
      conversion === null
        ? []
        : [
            {
              product: "payments",
              key: "conversion",
              day: "2026-12-14",
              value: 51,
              usual: 62,
              change: -11,
              isAnomaly: true,
              ...conversion,
            },
          ],
    listAuditEventsSince: async (_type, since) =>
      events.filter((event) => event.createdAt >= since),
  };
  const assistant = createDemoAssistant(readers);
  return (scenario: AssistantScenario) =>
    assistant.answer(scenario, { now: NOW, memberId: MEMBER_IDS.nikita });
}

const titles = (items: { title: string }[] = []) => items.map((item) => item.title);

describe("«Что просрочено?»", () => {
  it("называет просроченную задачу, исполнителя, срок и опоздание", async () => {
    const answer = await setup()("overdue");
    expect(answer.summary).toBe("Просрочена 1 задача.");
    expect(answer.sections[0].items).toEqual([
      {
        title: "Баг с историей переводов",
        detail: "Исполнитель: Артём. Срок — 12 дек., опоздание — 3 дня.",
        task: { id: demoTaskId(6), title: "Баг с историей переводов" },
      },
    ]);
  });

  it("срок сегодня и готовые задачи — не просрочка", async () => {
    const answer = await setup({
      6: { dueDate: TODAY },
      4: { dueDate: "2026-01-01", status: "done" },
    })("overdue");
    expect(answer).toMatchObject({ summary: "Просроченных задач нет.", sections: [] });
  });
});

describe("«Кто перегружен?»", () => {
  it("на демо-данных — Артём, 127%, и предложение отдать «Тёмную тему» Никите", async () => {
    const answer = await setup()("overload");
    expect(answer.summary).toBe("Перегружен 1 человек.");
    expect(titles(answer.sections[0].items)).toEqual(["Артём — 127%"]);
    expect(answer.suggestions).toHaveLength(1);
    expect(answer.suggestions[0]).toMatchObject({
      title: "Переназначить «Тёмная тема»: Артём → Никита",
      task: { id: demoTaskId(5) },
      toMemberId: MEMBER_IDS.nikita,
    });
    expect(answer.suggestions[0].reason).toContain("Артём: 127% → 87%. Никита: 40% → 80%.");
  });

  it("ровно 100% — не перегруз", async () => {
    // У Артёма было 38 ч: 14 + 12 + 12. Станет 30.
    const answer = await setup({ 4: { estimateHours: 6 } })("overload");
    expect(answer.summary).toBe("Перегруженных нет: у всех нагрузка не выше 100%.");
    expect(answer.suggestions).toEqual([]);
  });

  it("если любой вариант создаёт перегруз, предложения нет и об этом сказано", async () => {
    const answer = await setup({
      1: { estimateHours: 20 },
      2: { estimateHours: 20 },
      9: { estimateHours: 25 },
    })("overload");
    expect(answer.suggestions).toEqual([]);
    expect(answer.note).toContain("Переназначить некому");
  });
});

describe("«Что делать первым?»", () => {
  it("первые три по RICE среди задач к выполнению", async () => {
    const answer = await setup()("priorities");
    expect(answer.summary).toContain("«Баг с историей переводов»");
    expect(answer.sections[0].ordered).toBe(true);
    expect(titles(answer.sections[0].items)).toEqual([
      "Баг с историей переводов",
      "Новый онбординг",
      "Тёмная тема",
    ]);
  });

  it("после правки RICE порядок другой, неоценённые не советует", async () => {
    const answer = await setup({ 3: { riceReach: 90000 }, 5: { riceReach: null } })("priorities");
    expect(titles(answer.sections[0].items)).toEqual([
      "Новый онбординг",
      "Баг с историей переводов",
      "Опрос пользователей",
    ]);
  });

  it("нечего советовать — так и говорит", async () => {
    const none = { riceReach: null };
    const answer = await setup({ 3: none, 5: none, 6: none, 7: none })("priorities");
    expect(answer.summary).toContain("Оценённых задач к выполнению нет");
  });
});

describe("«Почему упала конверсия?»", () => {
  const taskTitles = (answer: AssistantAnswer) =>
    answer.sections.flatMap((section) => section.items.map((item) => item.task?.title));

  it("цифры из метрик, гипотезы по задачам, просроченная — первой", async () => {
    const answer = await setup()("conversion_drop");
    expect(answer.summary).toContain(
      "14 дек. конверсия оплаты — 51% вместо обычных 62%, это минус 11 п. п.",
    );
    expect(taskTitles(answer)).toEqual([
      "Баг с историей переводов",
      "Упростить экран оплаты",
      "Регресс-тестирование платежей",
      "Отчёт по конверсии",
    ]);
    expect(answer.sections[0].items[0].detail).toContain("просрочена на 3 дня");
    expect(answer.note).toContain("выдуманы");
  });

  it("другие цифры — другой ответ", async () => {
    const answer = await setup({}, [], { usual: 70, value: 60.5, change: -9.5 })("conversion_drop");
    expect(answer.summary).toContain("60,5% вместо обычных 70%, это минус 9,5 п. п.");
  });

  it("предлагает поднять приоритет неначатой задачи", async () => {
    const { suggestions } = await setup()("conversion_drop");
    expect(suggestions).toMatchObject([
      {
        kind: "raise_priority",
        title: "Поднять приоритет задачи «Баг с историей переводов»",
        task: { id: demoTaskId(6) },
        fromImpact: 1,
        toImpact: 2,
      },
    ]);
    expect(suggestions[0].reason).toMatch(/1 → 2, оценка: 6\s667 → 13\s333/);
  });

  it.each([
    ["задачу начали", { status: "in_progress" }],
    ["задачу не оценили", { riceReach: null }],
    ["влияние уже высокое", { riceImpact: 2 }],
  ] as const)("%s — гипотеза есть, предложения нет", async (_name, patch) => {
    const answer = await setup({ 6: patch })("conversion_drop");
    expect(taskTitles(answer)).toContain("Баг с историей переводов");
    expect(answer.suggestions).toEqual([]);
  });

  it("закрытые и посторонние задачи в гипотезы не попадают", async () => {
    const done = { status: "done" } as const;
    const answer = await setup({ 1: done, 8: done, 6: { title: "Непереводимое" } })(
      "conversion_drop",
    );
    expect(answer.summary).toContain("Незакрытых задач про оплату не нашлось");
    expect(taskTitles(answer)).toEqual(["Отчёт по конверсии"]);
    expect(answer.suggestions).toEqual([]);
  });

  it.each([
    ["в пределах обычного", { value: 60, isAnomaly: false }, "Резкого падения нет"],
    ["мало истории", { usual: null, change: null, isAnomaly: false }, "Сравнить не с чем"],
    ["нет данных", null, "Свежих данных о конверсии нет"],
  ])("%s — без гипотез и предложений", async (_name, conversion, summary) => {
    const answer = await setup({}, [], conversion)("conversion_drop");
    expect(answer.summary).toContain(summary);
    expect(answer).toMatchObject({ sections: [], suggestions: [] });
  });
});

describe("«Отчёт за неделю»", () => {
  const sectionItems = async (ask: ReturnType<typeof setup>, title: string) => {
    const { sections } = await ask("weekly_report");
    return titles(sections.find((section) => section.title === title)?.items);
  };
  const DAY = 24 * 60 * 60 * 1000;
  const event = (n: number, age: number, patch: Partial<AuditEvent>): Partial<AuditEvent> => ({
    entityId: demoTaskId(n),
    createdAt: new Date(NOW.getTime() - age),
    ...patch,
  });

  it("собирается из журнала и текущих задач", async () => {
    const ask = setup();
    expect((await ask("weekly_report")).summary).toBe(
      "За 7 дней: создано — 2, закрыто — 1, изменено — 3.",
    );
    expect(await sectionItems(ask, "Закрыто")).toEqual(["Обновить подсказки"]);
    expect(await sectionItems(ask, "Сейчас")).toEqual([
      "В работе: 4",
      "Просрочено: 1",
      "Перегружены: Артём (127%)",
    ]);
  });

  it("событие старше семи дней не входит, ровно семь — входит", async () => {
    const ask = setup({}, [
      event(3, 7 * DAY, { action: "created" }),
      event(7, 7 * DAY + 1, { action: "created" }),
    ]);
    const created = await sectionItems(ask, "Создано");
    expect(created).toContain("Новый онбординг");
    expect(created).not.toContain("Опрос пользователей");
  });

  it("закрыли и вернули в работу — это изменение, а не закрытие", async () => {
    const ask = setup({ 10: { status: "in_progress" } });
    expect(await sectionItems(ask, "Закрыто")).toEqual([]);
    expect(await sectionItems(ask, "Другие изменения")).toContain("Обновить подсказки");
  });
});

it("каждый ответ помечен как демо и начинается с вывода", async () => {
  for (const scenario of ASSISTANT_SCENARIOS) {
    const answer = await setup()(scenario);
    expect(answer.mode).toBe("demo");
    expect(answer.summary.length).toBeGreaterThan(0);
  }
});
