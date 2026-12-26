import { beforeEach, expect, it, vi } from "vitest";

import { listTasksWithAssignee, type TaskWithAssignee } from "@/modules/tasks/repository";
import { listTeamMembers } from "@/modules/team/repository";
import type { TeamMember } from "@/modules/team/schema";
import { getMemberWorkload, getTeamLoad } from "@/modules/team/service";

vi.mock("@/modules/tasks/repository", () => ({ listTasksWithAssignee: vi.fn() }));
vi.mock("@/modules/team/repository", () => ({ listTeamMembers: vi.fn() }));

beforeEach(() => {
  vi.mocked(listTeamMembers).mockResolvedValue([
    { id: "a", fullName: "Анна", weeklyCapacityHours: 30 },
    { id: "b", fullName: "Борис", weeklyCapacityHours: 0 },
  ] as TeamMember[]);
});

it("считает нагрузку каждого по его незакрытым задачам", async () => {
  vi.mocked(listTasksWithAssignee).mockResolvedValue([
    { assigneeId: "a", estimateHours: 20, status: "todo", deletedAt: null },
    { assigneeId: "a", estimateHours: 18, status: "review", deletedAt: null },
    { assigneeId: "a", estimateHours: 10, status: "done", deletedAt: null },
    { assigneeId: null, estimateHours: 5, status: "todo", deletedAt: null },
  ] as TaskWithAssignee[]);

  expect(await getTeamLoad()).toEqual([
    { id: "a", fullName: "Анна", busyHours: 38, capacityHours: 30, percent: 127 },
    { id: "b", fullName: "Борис", busyHours: 0, capacityHours: 0, percent: null },
  ]);
});

it("участник: остаток и незавершённые задачи по сроку, их сумма равна нагрузке", async () => {
  const task = (id: string, assigneeId: string, estimateHours: number) => ({
    id,
    title: id,
    assigneeId,
    estimateHours,
    status: "todo",
    dueDate: null,
  });
  vi.mocked(listTasksWithAssignee).mockResolvedValue([
    task("без срока", "a", 8),
    { ...task("просроченная", "a", 4.5), status: "review", dueDate: "2026-12-01" },
    { ...task("готовая", "a", 9), status: "done" },
    task("чужая", "b", 7),
  ] as TaskWithAssignee[]);

  const workload = await getMemberWorkload("a", "2026-12-17");
  expect(workload).toMatchObject({
    load: { fullName: "Анна", busyHours: 12.5, capacityHours: 30, percent: 42 },
    remainingHours: 17.5,
    tasks: [
      { id: "просроченная", displayStatus: "overdue" },
      { id: "без срока", displayStatus: "todo" },
    ],
  });
});

it("неизвестный участник — null", async () => {
  vi.mocked(listTasksWithAssignee).mockResolvedValue([]);
  expect(await getMemberWorkload("нет", "2026-12-17")).toBeNull();
});
