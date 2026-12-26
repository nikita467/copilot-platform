import { describe, expect, it } from "vitest";

import { RICE_IMPACT_VALUES } from "@/modules/tasks/schema";
import { calculateRiceScore } from "@/modules/tasks/rice";
import { getDisplayStatus } from "@/modules/tasks/task-status";
import { getBusyHours, getLoadPercent } from "@/modules/team/load";
import { DEMO_TASKS, DEMO_TEAM, MEMBER_IDS } from "@/seed/demo-data";
import { buildTaskRows } from "@/seed/seed";

const TODAY = "2026-12-04";

function taskByTitle(title: string) {
  const task = DEMO_TASKS.find((t) => t.title === title);
  if (!task) throw new Error(`Нет задачи «${title}»`);
  return task;
}

describe("демо-данные «Кварта»", () => {
  it("5 участников и 11 задач с уникальными id", () => {
    expect(DEMO_TEAM).toHaveLength(5);
    expect(DEMO_TASKS).toHaveLength(11);
    const ids = [...DEMO_TEAM, ...DEMO_TASKS].map((row) => row.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("у каждой задачи исполнитель из команды", () => {
    const memberIds = new Set(DEMO_TEAM.map((m) => m.id));
    for (const task of DEMO_TASKS) expect(memberIds.has(task.assigneeId)).toBe(true);
  });

  it("RICE даёт заданные числа, влияние только из допустимых значений", () => {
    const expected: Record<string, number> = {
      "Упростить экран оплаты": 8533,
      "Новый онбординг": 3200,
      "Тёмная тема": 1000,
      "Баг с историей переводов": 6667,
      "Опрос пользователей": 333,
    };
    const scores: Record<string, number | null> = {};
    for (const { title, rice } of DEMO_TASKS) {
      if (!rice) continue;
      const score = calculateRiceScore(rice);
      scores[title] = score === null ? null : Math.round(score);
      expect(RICE_IMPACT_VALUES).toContain(rice.impact);
    }
    expect(scores).toEqual(expected);
  });

  it("загрузка по незакрытым задачам: Артём перегружен на 127%", () => {
    const load = Object.fromEntries(
      DEMO_TEAM.map((member) => {
        const busy = getBusyHours(DEMO_TASKS.filter((t) => t.assigneeId === member.id));
        return [member.id, [busy, getLoadPercent(busy, member.weeklyCapacityHours)]];
      }),
    );
    expect(load).toEqual({
      [MEMBER_IDS.nikita]: [12, 40],
      [MEMBER_IDS.alina]: [22, 73],
      [MEMBER_IDS.artem]: [38, 127],
      [MEMBER_IDS.maria]: [14, 47],
      [MEMBER_IDS.denis]: [20, 67],
    });
  });

  it("на сегодня просрочена только задача 6, а в базе у неё обычный статус", () => {
    const rows = buildTaskRows(TODAY);
    const overdue = rows.filter(
      (row) =>
        getDisplayStatus({ status: row.status ?? "todo", dueDate: row.dueDate ?? null }, TODAY) ===
        "overdue",
    );
    expect(overdue.map((row) => row.title)).toEqual(["Баг с историей переводов"]);
    expect(taskByTitle("Баг с историей переводов").status).toBe("todo");
    expect(rows.find((row) => row.title === "Баг с историей переводов")?.dueDate).toBe(
      "2026-12-01",
    );
  });
});
