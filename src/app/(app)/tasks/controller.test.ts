import { io } from "next/cache";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { getTaskBoard, getTaskList } from "@/modules/tasks/service";

import { loadTaskBoard, loadTaskList } from "./controller";

vi.mock("next/cache", () => ({ io: vi.fn() }));
vi.mock("@/lib/current-member", () => ({ getCurrentUser: vi.fn() }));
vi.mock("@/modules/tasks/service", () => ({
  getAssigneeOptions: vi.fn(),
  getBacklog: vi.fn(),
  getTaskBoard: vi.fn(),
  getTaskList: vi.fn(),
}));

beforeEach(() => {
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
