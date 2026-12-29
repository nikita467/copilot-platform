import { io } from "next/cache";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { getAssigneeOptions, getTaskBoard, getTaskList } from "@/modules/tasks/service";

import { loadTaskBoard, loadTaskList } from "./controller";

vi.mock("next/cache", () => ({ io: vi.fn() }));
vi.mock("@/lib/current-member", () => ({ getCurrentUser: vi.fn() }));
vi.mock("@/modules/tasks/service", () => ({
  getAssigneeOptions: vi.fn(),
  getBacklog: vi.fn(),
  getTaskBoard: vi.fn(),
  getTaskList: vi.fn(),
}));

const ALINA = { id: "a0000000-0000-4000-8000-000000000002", fullName: "Алина" };

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getAssigneeOptions).mockResolvedValue([ALINA]);
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 1, 12));
  // Пока ждём io(), наступает день настоящего запроса.
  vi.mocked(io).mockImplementation(async () => {
    vi.setSystemTime(new Date(2026, 11, 15, 12));
  });
});
afterEach(() => {
  vi.useRealTimers();
});

const today = expect.objectContaining({ today: "2026-12-15" });

it("список берёт дату после io(): она относится к запросу, а не к заготовке страницы", async () => {
  await loadTaskList({});
  expect(getTaskList).toHaveBeenCalledExactlyOnceWith(today);
});

it("доска тоже, и отдаёт ту же дату интерфейсу", async () => {
  expect(await loadTaskBoard({})).toEqual(today);
  expect(getTaskBoard).toHaveBeenCalledExactlyOnceWith(today);
});

it("доска: известный исполнитель попадает в фильтр, неизвестный и неверный — нет", async () => {
  const stranger = "a0000000-0000-4000-8000-000000000099";
  for (const [assignee, expected] of [
    [ALINA.id, ALINA.id],
    [stranger, null],
    ["Алина", null],
  ] as const) {
    const { query, assignees } = await loadTaskBoard({ view: "board", assignee });
    expect(query.assignee).toBe(expected);
    expect(assignees).toEqual([ALINA]);
    expect(getTaskBoard).toHaveBeenLastCalledWith(
      expect.objectContaining({ assigneeId: expected }),
    );
  }
});
