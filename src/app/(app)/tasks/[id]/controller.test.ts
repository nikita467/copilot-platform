import { io } from "next/cache";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { getTaskCard } from "@/modules/tasks/service";
import type { TaskCard } from "@/modules/tasks/types";

import { loadTaskCard } from "./controller";

vi.mock("next/cache", () => ({ io: vi.fn() }));
vi.mock("@/lib/current-member", () => ({ getCurrentUser: vi.fn() }));
vi.mock("@/modules/knowledge/task-case-service", () => ({ getTaskCases: vi.fn() }));
vi.mock("@/modules/tasks/service", () => ({ getTaskCard: vi.fn(), getAssigneeOptions: vi.fn() }));

const ID = "b0000000-0000-4000-8000-000000000005";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

it("дату берёт после io(): она относится к запросу, а не к заготовке страницы", async () => {
  vi.setSystemTime(new Date(2026, 11, 1, 12));
  // Пока ждём io(), наступает день настоящего запроса.
  vi.mocked(io).mockImplementation(async () => {
    vi.setSystemTime(new Date(2026, 11, 15, 12));
  });
  vi.mocked(getTaskCard).mockResolvedValue({ id: ID } as TaskCard);

  await loadTaskCard(ID);

  expect(getTaskCard).toHaveBeenCalledExactlyOnceWith(ID, "2026-12-15");
});
