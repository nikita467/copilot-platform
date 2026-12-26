import { describe, expect, it } from "vitest";

import { getDisplayStatus } from "@/modules/tasks/task-status";
import { getBusyHours, getLoadPercent } from "@/modules/team/load";
import { DEMO_TASKS, DEMO_TEAM, demoTaskId, MEMBER_IDS } from "@/seed/demo-data";
import { DEMO_EVENTS } from "@/seed/demo-events";
import { DEMO_NOTIFICATIONS } from "@/seed/demo-notifications";
import { buildNotificationRows, buildTaskRows } from "@/seed/seed";

const [overdue, overload, suggestion] = DEMO_NOTIFICATIONS;

function busyHours(memberId: string) {
  return getBusyHours(DEMO_TASKS.filter((task) => task.assigneeId === memberId));
}

function taskOf(taskId: string) {
  const task = DEMO_TASKS.find(({ id }) => id === taskId);
  if (!task) throw new Error(`Нет демо-задачи ${taskId}`);
  return task;
}

describe("демо-уведомления «Кварты»", () => {
  it("три уведомления для Никиты: просрочка, перегруз, предложение ассистента", () => {
    expect(DEMO_NOTIFICATIONS.map((n) => n.type)).toEqual([
      "task_overdue",
      "member_overload",
      "assistant_suggestion",
    ]);
    expect(DEMO_NOTIFICATIONS.every((n) => n.recipientId === MEMBER_IDS.nikita)).toBe(true);
    const rows = [...DEMO_TEAM, ...DEMO_TASKS, ...DEMO_EVENTS, ...DEMO_NOTIFICATIONS];
    expect(new Set(rows.map((row) => row.id)).size).toBe(rows.length);
  });

  it("просрочка ведёт на задачу, которая действительно просрочена", () => {
    const task = taskOf(overdue.taskId);
    expect(overdue.title).toContain(`«${task.title}»`);
    const row = buildTaskRows("2026-12-04").find(({ id }) => id === task.id);
    const timing = { status: task.status, dueDate: row?.dueDate ?? null };
    expect(getDisplayStatus(timing, "2026-12-04")).toBe("overdue");
  });

  it("перегруз и предложение ведут на «Тёмную тему», и сейчас она у Артёма", () => {
    expect([overload.taskId, suggestion.taskId]).toEqual([demoTaskId(5), demoTaskId(5)]);
    expect(taskOf(suggestion.taskId)).toMatchObject({
      title: "Тёмная тема",
      assigneeId: MEMBER_IDS.artem,
    });
  });

  it("числа в текстах совпадают с задачами", () => {
    const artem = busyHours(MEMBER_IDS.artem);
    const nikita = busyHours(MEMBER_IDS.nikita);
    const moved = taskOf(suggestion.taskId).estimateHours;
    const load = (hours: number) => `${getLoadPercent(hours, 30)}%`;

    expect(overload.title).toContain(load(artem));
    expect(overload.body).toContain(`${artem} ч`);
    expect(suggestion.body).toContain(`со ${load(artem)} до ${load(artem - moved)}`);
    // Предложение не должно переносить перегруз на другого человека.
    expect(getLoadPercent(artem - moved, 30)).toBeLessThanOrEqual(100);
    expect(getLoadPercent(nikita + moved, 30)).toBeLessThanOrEqual(100);
    expect(suggestion.body).toContain(`с ${load(nikita)} до ${load(nikita + moved)}`);
  });

  it("строки для базы: непрочитанные, время отсчитывается от запуска seed", () => {
    const rows = buildNotificationRows(new Date("2026-12-04T12:00:00Z"));
    expect(rows[0].createdAt).toEqual(new Date("2026-12-04T04:00:00Z"));
    expect(rows.every((row) => row.isRead === false)).toBe(true);
  });
});
