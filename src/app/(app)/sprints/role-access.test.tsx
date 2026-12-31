// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { currentUserCan } from "@/lib/current-member";
import messages from "@/messages/ru.json";
import { can } from "@/modules/auth/permissions";
import type { SprintBurndown, SprintDay, SprintView } from "@/modules/sprints/types";
import type { AppRole } from "@/modules/users/schema";

import { loadSprintBurndown, loadSprintDay, loadSprintPage } from "./[id]/controller";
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
vi.mock("./[id]/controller", () => ({
  loadSprintBurndown: vi.fn(),
  loadSprintDay: vi.fn(),
  loadSprintPage: vi.fn(),
}));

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

async function open(role: AppRole, change: Partial<SprintView> = {}, search = {}) {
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
  render(
    await SprintPage({
      params: Promise.resolve({ id: "s1" }),
      searchParams: Promise.resolve(search),
    } as never),
  );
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

describe("вкладка «По дням»", () => {
  const DATE = "2026-12-29";
  const day = (change: Partial<SprintDay>): SprintDay => ({
    date: DATE,
    kind: "past",
    people: [],
    ...change,
  });
  const openDay = async (view: SprintDay, change: Partial<SprintView> = {}) => {
    vi.mocked(loadSprintDay).mockResolvedValue({ day: view, today: "2026-12-31" });
    await open("viewer", change, { view: "days", day: DATE });
  };

  it("показывает людей, события дня и тех, кто ничего не делал", async () => {
    await openDay(
      day({
        people: [
          {
            id: "m1",
            name: "Алина",
            tasks: [
              {
                taskId: "t1",
                title: TITLE,
                status: "review",
                due: false,
                events: [
                  { type: "status", status: "review", at: "2026-12-29T09:00:00.000Z" },
                  { type: "assignee", from: null, to: "Алина", at: "2026-12-29T08:00:00.000Z" },
                ],
              },
            ],
          },
          { id: "m2", name: "Денис", tasks: [] },
        ],
      }),
    );
    expect(loadSprintDay).toHaveBeenCalledWith("s1", DATE);
    expect(screen.getByRole("heading", { name: "Денис" })).toBeTruthy();
    expect(screen.getByText(t.days.noWork)).toBeTruthy();
    expect(screen.getByText(t.days.events.review, { exact: false })).toBeTruthy();
    expect(screen.getByText("Передана: Не назначен → Алина", { exact: false })).toBeTruthy();
    expect(screen.queryByText(t.tasks.title)).toBeNull();
  });

  it("лента: выбранный день отмечен, сегодня подписано", async () => {
    await openDay(day({}));
    const strip = within(screen.getByRole("navigation", { name: t.days.strip }));
    expect(strip.getAllByRole("link")).toHaveLength(14);
    const selected = strip.getByRole("link", { current: true, name: "вт 29 дек." });
    expect(selected.getAttribute("href")).toBe(`/sprints/s1?view=days&day=${DATE}`);
    expect(strip.getByRole("link", { name: "сегодня 31 дек." })).toBeTruthy();
  });

  it("длинный спринт: дни по две недели", async () => {
    await openDay(day({}), { startDate: "2026-12-01", endDate: "2099-01-01" });
    const strip = within(screen.getByRole("navigation", { name: t.days.strip }));
    expect(strip.getAllByRole("link")).toHaveLength(16);
    const href = (name: string) => strip.getByRole("link", { name }).getAttribute("href");
    expect(href(t.days.earlier)).toContain("day=2026-12-28");
    expect(href(t.days.later)).toContain("day=2027-01-12");
  });

  it("пустой день объяснён: сроков нет, спринт закрыт, задач не было", async () => {
    for (const [kind, text] of [
      ["future", t.days.noDueTitle],
      ["closed", t.days.closedTitle],
      ["today", t.days.emptyTitle],
    ] as const) {
      await openDay(day({ kind }));
      expect(screen.getByText(text)).toBeTruthy();
      expect(screen.queryByText(t.days.futureNotice) !== null).toBe(kind === "future");
      cleanup();
    }
  });
});

describe("вкладка «Остаток часов»", () => {
  const none = { tasks: 0, hours: 0 };
  const left = { planned: 10, added: 6, unestimated: 0 };
  const burndown: SprintBurndown = {
    days: [
      { date: "2026-12-30", kind: "past", plan: 5, left },
      { date: "2026-12-31", kind: "today", plan: 2.5, left: { ...left, planned: 4 } },
      { date: "2027-01-01", kind: "future", plan: 0, left: null },
    ],
    planned: { tasks: 1, hours: 10 },
    added: { tasks: 1, hours: 6 },
    removed: none,
    now: { ...left, planned: 4 },
    unestimated: 0,
  };
  const openChart = async (change: Partial<SprintBurndown>, sprintChange = {}) => {
    vi.mocked(loadSprintBurndown).mockResolvedValue({ ...burndown, ...change });
    await open("viewer", sprintChange, { view: "burndown" });
  };
  const rows = () =>
    screen.getAllByRole("row").map((row) =>
      within(row)
        .queryAllByRole("cell")
        .map((cell) => cell.textContent.replace(/\s/g, " ")),
    );

  it("таблица: план, остаток и добавленное отдельно, у будущего дня факта нет", async () => {
    await openChart({});
    expect(rows().slice(1)).toEqual([
      ["5 ч", "16 ч", "10 ч", "6 ч"],
      ["2,5 ч", "10 ч", "4 ч", "6 ч"],
      ["0 ч", ...Array(3).fill(`—${t.burndown.empty.future}`)],
    ]);
    expect(screen.getByRole("rowheader", { name: /сегодня/ })).toBeTruthy();
    expect(screen.getByText(t.burndown.notes.today)).toBeTruthy();
    expect(screen.queryByText(t.tasks.title)).toBeNull();
  });

  it("говорит, сколько задач без оценки не учтено, и что убранные — не работа", async () => {
    await openChart({
      unestimated: 2,
      removed: { tasks: 1, hours: 3 },
      now: { ...left, unestimated: 2 },
      days: [{ ...burndown.days[0], left: { ...left, unestimated: 2 } }],
    });
    expect(screen.getByText(/Задач без оценки: 2\./)).toBeTruthy();
    expect(screen.getByRole("columnheader", { name: t.burndown.columns.unestimated })).toBeTruthy();
    expect(rows()[1].at(-1)).toBe("2");
    expect(screen.getByText(t.burndown.notes.removed)).toBeTruthy();
  });

  it("взятые задачи без оценок: линии плана нет, и это объяснено", async () => {
    await openChart({
      planned: { tasks: 1, hours: 0 },
      days: burndown.days.map((day) => ({ ...day, plan: null })),
    });
    expect(screen.getByText(t.burndown.notes.noPlan)).toBeTruthy();
    const legend = within(screen.getByRole("list", { name: t.burndown.legend.label }));
    expect(legend.queryByText(t.burndown.legend.plan)).toBeNull();
  });

  it("рисовать нечего: выходные, без оценок, пусто", async () => {
    const empty: Partial<SprintBurndown> = {
      planned: none,
      added: none,
      days: [{ ...burndown.days[2], plan: null }],
    };
    const cases: [Partial<SprintBurndown>, string][] = [
      [{ ...empty, days: [] }, t.burndown.noDaysTitle],
      [{ ...empty, unestimated: 1 }, t.burndown.noHoursTitle],
      [empty, t.burndown.emptyTitle],
    ];
    for (const [change, title] of cases) {
      await openChart(change);
      expect(screen.getByText(title)).toBeTruthy();
      expect(screen.queryByRole("table")).toBeNull();
      cleanup();
    }
  });
});
