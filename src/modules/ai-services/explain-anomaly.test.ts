import { describe, expect, it } from "vitest";

import { explainAnomaly, type AnomalyData } from "@/modules/ai-services/explain-anomaly";
import type { ExplainedAnomaly, FunnelLoss, MetricCheck } from "@/modules/metrics/types";
import { buildBacklog } from "@/modules/tasks/backlog";
import type { Task } from "@/modules/tasks/schema";
import { toTaskListItem } from "@/modules/tasks/task-list";
import { getBusyHours, getLoadPercent } from "@/modules/team/load";
import { DEMO_TEAM, demoTaskId, MEMBER_IDS } from "@/seed/demo-data";
import { buildTaskRows } from "@/seed/seed";

// Задачи и команда — как в seed, но без базы.

const TODAY = "2026-12-15";

const CHECK: MetricCheck = {
  product: "payments",
  key: "conversion",
  day: "2026-12-14",
  value: 51,
  usual: 61.8,
  change: -10.8,
  isAnomaly: true,
};
const FUNNEL: FunnelLoss = {
  main: "submitted",
  steps: [
    { step: "submitted", value: 53.2, usual: 64.4, lost: 10.7 },
    { step: "succeeded", value: 95.9, usual: 96, lost: 0.1 },
  ],
};
const REFUSALS: FunnelLoss = { ...FUNNEL, main: "succeeded" };

function build(
  anomalies: ExplainedAnomaly[],
  patches: Record<number, Partial<Task>> = {},
): AnomalyData {
  const byId = new Map(Object.entries(patches).map(([n, patch]) => [demoTaskId(Number(n)), patch]));
  const rows = buildTaskRows(TODAY).map((row) => {
    const task = { ...row, ...byId.get(row.id ?? "") } as Task;
    const assignee = DEMO_TEAM.find(({ id }) => id === task.assigneeId);
    return { ...task, assigneeName: assignee?.fullName ?? null };
  });
  return {
    checks: anomalies.map(({ check }) => check),
    anomalies,
    tasks: rows.map((row) => toTaskListItem(row, TODAY)),
    backlog: buildBacklog(rows),
    load: DEMO_TEAM.map(({ id, fullName, weeklyCapacityHours }) => {
      const busyHours = getBusyHours(rows.filter((row) => row.assigneeId === id));
      const percent = getLoadPercent(busyHours, weeklyCapacityHours);
      return { id, fullName, busyHours, capacityHours: weeklyCapacityHours, percent };
    }),
    today: TODAY,
  };
}

const drop = [{ check: CHECK, funnel: FUNNEL }];

describe("объяснение аномалии", () => {
  it("называет шаг с потерей и показывает оба шага", () => {
    const { summary, sections, mode, note } = explainAnomaly(build(drop));
    expect(summary).toBe(
      "Платежи, конверсия: 51% вместо обычных 61,8%, 14 дек. Основная потеря — до отправки: люди открывают экран, но не отправляют операцию.",
    );
    expect(sections[0]).toEqual({
      title: "Где потеря: Платежи, конверсия",
      items: [
        "Отправили из открывших экран: 53,2% вместо обычных 64,4%. Здесь потеряно около 10,7 п. п. конверсии.",
        "Прошло из отправленных: 95,9% вместо обычных 96%.",
      ],
    });
    expect(mode).toBe("demo");
    expect(note).toContain("без ИИ");
  });

  it("гипотезы — только про этот шаг, остальные названы менее вероятными", () => {
    const [, { title, items }] = explainAnomaly(build(drop)).sections;
    expect(title).toContain("не доказаны");
    expect(items).toHaveLength(3);
    expect(items[0]).toContain("«Баг с историей переводов», исполнитель: Артём");
    expect(items[0]).toContain("просрочена на 3 дня");
    expect(items[1]).toContain("«Упростить экран оплаты»");
    expect(items[2]).toMatch(/^Менее вероятно: Сбой при проведении платежей/);
  });

  it("потеря на отказах — вперёд выходит сбой платежей", () => {
    const failed = { check: { ...CHECK, key: "failed" as const }, funnel: REFUSALS };
    const { sections, suggestions } = explainAnomaly(build([failed]));
    expect(sections[1].items[0]).toContain("«Регресс-тестирование платежей»");
    // Денис не перегружен: снимать с него нечего.
    expect(suggestions).toEqual([]);
  });

  it("предлагает снять с перегруженного Артёма «Тёмную тему», а не баг из гипотезы", () => {
    const { sections, suggestions } = explainAnomaly(build(drop));
    expect(suggestions).toMatchObject([
      {
        kind: "reassign_task",
        title: "Переназначить «Тёмная тема»: Артём → Никита",
        task: { id: demoTaskId(5) },
        fromMemberId: MEMBER_IDS.artem,
        toMemberId: MEMBER_IDS.nikita,
      },
    ]);
    expect(sections[2].items.at(-1)).toContain("«Баг с историей переводов»");
    expect(sections[2].items.at(-1)).toContain("127%");
  });

  it.each([
    ["исполнитель не перегружен", { 4: { estimateHours: 6 } }],
    ["отдать можно только саму задачу из гипотезы", { 5: { status: "in_progress" } }],
  ] as const)("%s — предложения нет", (_name, patches) => {
    const { sections, suggestions } = explainAnomaly(build(drop, patches));
    expect(suggestions).toEqual([]);
    expect(sections[2].items).toHaveLength(1);
  });

  it("другой продукт или метрика вне воронки — без гипотез про оплату", () => {
    const transfers = { check: { ...CHECK, product: "transfers" as const }, funnel: FUNNEL };
    const refunded = { check: { ...CHECK, key: "refunded" as const }, funnel: null };
    const { sections, suggestions } = explainAnomaly(build([transfers, refunded]));
    expect(sections.map(({ title }) => title)).toEqual([
      "Где потеря: Переводы, конверсия",
      "Где потеря: Платежи, доля возвратов",
      "Гипотезы по задачам, не доказаны",
      "Что сделать",
    ]);
    expect(sections[1].items).toEqual(["По шагам эту метрику не разложить."]);
    expect(sections[2].items).toEqual([expect.stringContaining("не нашлось")]);
    expect(suggestions).toEqual([]);
  });

  it("заготовка разбора: цифры, потеря и причины с пометкой «не доказано»", () => {
    const { caseDrafts } = explainAnomaly(build(drop));
    expect(caseDrafts).toHaveLength(1);
    const { anomaly, title, problem } = caseDrafts![0];
    expect(anomaly).toEqual({ product: "payments", key: "conversion", day: "2026-12-14" });
    expect(title).toBe("Разбор: платежи, конверсия, 14 дек.");
    const [what, loss, causes] = problem.split("\n\n");
    expect(what).toBe("Платежи, конверсия: 51% вместо обычных 61,8%, 14 дек.");
    expect(loss).toMatch(/^Где потеря:\n— Отправили из открывших экран: 53,2%/);
    expect(causes).toMatch(/^Возможные причины, не доказано:\n— /);
    expect(causes).toContain("«Баг с историей переводов»");
    // Менее вероятные и совет передать задачу в разбор не попадают.
    expect(problem).not.toContain("Менее вероятно");
    expect(problem).not.toContain("Тёмная тема");
  });

  it("у каждой аномалии своя заготовка; чужие гипотезы в неё не попадают", () => {
    const transfers = { check: { ...CHECK, product: "transfers" as const }, funnel: FUNNEL };
    const { caseDrafts } = explainAnomaly(build([...drop, transfers]));
    expect(caseDrafts?.map(({ title }) => title)).toEqual([
      "Разбор: платежи, конверсия, 14 дек.",
      "Разбор: переводы, конверсия, 14 дек.",
    ]);
    expect(caseDrafts?.[1].problem).not.toContain("Возможные причины");
    expect(explainAnomaly(build([])).caseDrafts).toBeUndefined();
  });

  it("объяснять нечего — так и говорит", () => {
    const empty = build([]);
    const normal = { ...CHECK, isAnomaly: false };
    const unknown = { ...normal, usual: null, change: null };
    expect(explainAnomaly(empty).summary).toContain("Свежих данных");
    expect(explainAnomaly({ ...empty, checks: [unknown] }).summary).toContain("Истории пока мало");
    const calm = explainAnomaly({ ...empty, checks: [normal, unknown] });
    expect(calm.summary).toContain("Аномалий нет");
    expect(calm.sections).toEqual([]);
  });
});
