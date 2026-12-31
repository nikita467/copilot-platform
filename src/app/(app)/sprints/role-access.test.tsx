// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { currentUserCan } from "@/lib/current-member";
import messages from "@/messages/ru.json";
import { can } from "@/modules/auth/permissions";
import type { SprintView } from "@/modules/sprints/types";
import type { AppRole } from "@/modules/users/schema";

import { loadSprintPage } from "./[id]/controller";
import SprintPage from "./[id]/page";
import { loadSprints } from "./controller";
import { SprintsListSection } from "./list-section";

// Что видит роль на экранах спринтов. Отказ сервера проверяют тесты сервиса.

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/lib/current-member", () => ({ currentUserCan: vi.fn() }));
vi.mock("./actions", () => ({
  addSprintTasksAction: vi.fn(),
  closeSprintAction: vi.fn(),
  removeSprintTaskAction: vi.fn(),
  updateSprintAction: vi.fn(),
}));
vi.mock("./controller", () => ({ loadSprints: vi.fn() }));
vi.mock("./[id]/controller", () => ({ loadSprintPage: vi.fn() }));

const t = messages.Sprints.sprint;
const TITLE = "Экран оплаты";
const REMOVE = t.tasks.remove.replace("{title}", TITLE);
const sprint: SprintView = {
  id: "s1",
  title: "Спринт 25",
  goal: "Цель спринта",
  startDate: "2026-12-21",
  endDate: "2027-01-03",
  state: "active",
  closedAt: null,
  createdBy: "Никита",
  totals: { tasks: 1, done: 0, hours: 4, doneHours: 0, unestimated: 0 },
  tasks: [
    {
      id: "st1",
      taskId: "t1",
      title: TITLE,
      assigneeName: null,
      estimateHours: 4,
      status: "todo",
      displayStatus: "todo",
      addedAt: "2026-12-22T09:00:00.000Z",
      addedLater: true,
      unfinished: false,
    },
  ],
  removed: [],
};

async function open(role: AppRole, change: Partial<SprintView> = {}) {
  const view = { ...sprint, ...change };
  const isOpen = view.state !== "closed";
  vi.mocked(currentUserCan).mockImplementation(async (permission) => can(role, permission));
  vi.mocked(loadSprintPage).mockResolvedValue({
    sprint: view,
    can: {
      manage: isOpen && can(role, "sprints.manage"),
      plan: isOpen && can(role, "sprints.plan"),
    },
    candidates: [],
  });
  render(await SprintPage({ params: Promise.resolve({ id: "s1" }) } as never));
}
const buttons = () =>
  screen
    .queryAllByRole("button")
    .map((button) => button.getAttribute("aria-label") ?? button.textContent);

beforeEach(() => vi.resetAllMocks());
afterEach(cleanup);

it("владелец правит, закрывает, добавляет и убирает", async () => {
  await open("owner");
  expect(buttons()).toEqual([t.edit, t.close.button, t.add.button, REMOVE]);
  expect(screen.getByText(t.tasks.addedLater)).toBeTruthy();
});

it("участник только добавляет и убирает, без слов «только просмотр»", async () => {
  await open("member");
  expect(buttons()).toEqual([t.add.button, REMOVE]);
  expect(screen.queryByText(messages.Auth.readOnly)).toBeNull();
});

it("наблюдатель видит задачи без кнопок и объяснение", async () => {
  await open("viewer");
  expect(buttons()).toEqual([]);
  expect(screen.getByRole("link", { name: TITLE }).getAttribute("href")).toBe("/tasks/t1");
  expect(screen.getByText(messages.Auth.readOnly)).toBeTruthy();
});

it("закрытый: кнопок нет и у владельца, недоделанная с пометкой", async () => {
  await open("owner", {
    state: "closed",
    closedAt: "2027-01-02T12:00:00.000Z",
    tasks: [{ ...sprint.tasks[0], unfinished: true }],
  });
  expect(buttons()).toEqual([]);
  expect(screen.getByText(t.closedNotice)).toBeTruthy();
  expect(screen.getByText(t.tasks.unfinished)).toBeTruthy();
});

it("пустой спринт: подсказка по роли", async () => {
  await open("member", { tasks: [] });
  expect(screen.getByText(t.tasks.emptyPlan)).toBeTruthy();
  cleanup();
  await open("viewer", { tasks: [] });
  expect(screen.getByText(t.tasks.emptyView)).toBeTruthy();
});

it("список: группы по состоянию, пустые группы не показаны", async () => {
  vi.mocked(loadSprints).mockResolvedValue([
    sprint,
    { ...sprint, id: "s0", title: "Спринт 24", state: "closed" },
  ]);
  render(await SprintsListSection());
  const groups = messages.Sprints.groups;
  expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
    groups.current,
    groups.closed,
  ]);
});

it("спринтов нет: создать предлагаем только тому, кто может", async () => {
  vi.mocked(loadSprints).mockResolvedValue([]);
  for (const role of ["owner", "member"] as const) {
    vi.mocked(currentUserCan).mockImplementation(async (permission) => can(role, permission));
    render(await SprintsListSection());
    const { emptyDescription, emptyReadOnly } = messages.Sprints;
    expect(screen.getByText(role === "owner" ? emptyDescription : emptyReadOnly)).toBeTruthy();
    cleanup();
  }
});
