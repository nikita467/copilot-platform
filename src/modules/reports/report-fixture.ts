import type { WeeklyReport } from "@/modules/reports/types";
import type { TaskListItem } from "@/modules/tasks/types";

// Выдуманный отчёт для тестов страницы и PDF.

export const reportTask = (n: number, fields: Partial<TaskListItem> = {}): TaskListItem => ({
  id: `task-${n}`,
  title: `Задача ${n}`,
  assigneeId: "m1",
  assigneeName: "Алина",
  estimateHours: 4,
  dueDate: "2026-12-20",
  riceScore: null,
  status: "in_progress",
  displayStatus: "overdue",
  ...fields,
});

export const EMPTY_REPORT: WeeklyReport = {
  period: { from: "2026-12-17", to: "2026-12-24" },
  tasks: { total: 0, byStatus: [], overdue: [], created: [], closed: [] },
  load: [],
  conversion: null,
  rooms: [],
};

export const FULL_REPORT: WeeklyReport = {
  period: { from: "2026-12-17", to: "2026-12-24" },
  tasks: {
    total: 6,
    byStatus: [
      { status: "todo", count: 1 },
      { status: "in_progress", count: 2 },
      { status: "review", count: 0 },
      { status: "done", count: 3 },
    ],
    overdue: [reportTask(1), reportTask(2, { assigneeName: null, assigneeId: null })],
    created: [reportTask(3, { displayStatus: "todo", status: "todo", dueDate: null })],
    closed: [reportTask(4, { displayStatus: "done", status: "done" })],
  },
  load: [
    { id: "m1", fullName: "Алина", busyHours: 38, capacityHours: 30, percent: 127 },
    { id: "m2", fullName: "Артём", busyHours: 0, capacityHours: 0, percent: null },
  ],
  conversion: {
    latest: { value: 51, weekStart: "2026-12-14" },
    previous: { value: 62, weekStart: "2026-12-07" },
    change: -11,
  },
  rooms: [
    {
      id: "r1",
      title: "Планирование релиза",
      type: "planning",
      decisions: [{ taskId: "task-3", taskTitle: "Задача 3", text: "Берём в релиз", hours: 10 }],
      outcomes: [{ kind: "task", targetId: "task-9", title: "Анимации", deleted: false }],
    },
  ],
};
