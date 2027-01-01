// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { currentUserCan } from "@/lib/current-member";
import messages from "@/messages/ru.json";
import { TASK_STATUSES } from "@/modules/tasks/task-status";
import type { BacklogItem, TaskCard, TaskListItem } from "@/modules/tasks/types";

import { loadAssigneeOptions, loadTaskCard, loadTaskCases } from "./[id]/controller";
import TaskPage from "./[id]/page";
import { BacklogSection } from "./backlog-section";
import { TaskBoardSection } from "./board-section";
import { loadBacklog, loadTaskBoard, loadTaskList } from "./controller";
import { TaskListSection } from "./list-section";
import { parseTaskListQuery } from "./query";

// Что видит роль на экранах задач. Отказ сервера проверяют тесты сервисов.

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/lib/current-member", () => ({ currentUserCan: vi.fn() }));
vi.mock("./actions", () => ({ createTaskAction: vi.fn(), loadAssigneeOptionsAction: vi.fn() }));
vi.mock("./[id]/actions", () => ({ updateTaskAction: vi.fn(), changeTaskStatusAction: vi.fn() }));
vi.mock("./[id]/case-actions", () => ({ createTaskCaseAction: vi.fn() }));
vi.mock("./controller", () => ({
  loadBacklog: vi.fn(),
  loadTaskBoard: vi.fn(),
  loadTaskList: vi.fn(),
}));
vi.mock("./[id]/controller", () => ({
  loadAssigneeOptions: vi.fn(),
  loadTaskCard: vi.fn(),
  loadTaskCases: vi.fn(),
  loadTaskSprint: async () => null,
  toEditFormValues: () => ({}),
}));

const TITLE = "Экран оплаты";
const rice = { reach: 100, impact: 2, confidence: 80, effort: 2, score: 80 };
const task = {
  id: "t1",
  title: TITLE,
  assigneeId: null,
  assigneeName: null,
  estimateHours: 4,
  dueDate: null,
  status: "todo",
  displayStatus: "todo",
  riceScore: 80,
} as TaskListItem;
const card = { ...task, rice, history: [] } as unknown as TaskCard;
const backlogItem = {
  ...task,
  rice,
  rank: 1,
  isTopPick: false,
  needsEstimate: false,
} as unknown as BacklogItem;
const query = parseTaskListQuery({});

const setRole = (canEdit: boolean) => vi.mocked(currentUserCan).mockResolvedValue(canEdit);
const buttons = () => screen.queryAllByRole("button").map((button) => button.textContent);

function mockBoard(items: TaskListItem[], total = items.length) {
  vi.mocked(loadTaskBoard).mockResolvedValue({
    columns: TASK_STATUSES.map((status) => ({ status, items: status === "todo" ? items : [] })),
    total,
    query: parseTaskListQuery({ view: "board" }),
    assignees: [{ id: "a1", fullName: "Алина" }],
    today: "2026-12-22",
  });
}

beforeEach(() => vi.resetAllMocks());
afterEach(cleanup);

describe("доска", () => {
  const handle = messages.TaskBoard.dnd.handle.replace("{title}", TITLE);
  const menu = messages.TaskBoard.statusMenu.replace("{title}", TITLE);

  it("можно менять — есть ручка и меню статуса", async () => {
    setRole(true);
    mockBoard([task]);
    render(await TaskBoardSection({ params: {} }));
    expect(screen.getByRole("button", { name: handle })).toBeTruthy();
    expect(screen.getByRole("button", { name: menu })).toBeTruthy();
  });

  it("только просмотр — те же карточки и колонки без кнопок и подсказок о переносе", async () => {
    setRole(false);
    mockBoard([task]);
    const { container } = render(await TaskBoardSection({ params: {} }));
    expect(screen.getByRole("link", { name: TITLE }).getAttribute("href")).toBe("/tasks/t1");
    expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(TASK_STATUSES.length);
    expect(buttons()).toEqual([]);
    expect(container.textContent).not.toContain(messages.TaskBoard.dnd.instructions);
    // Доску по-прежнему можно листать с клавиатуры.
    const region = screen.getByRole("region", { name: messages.TaskBoard.region });
    expect(region.tabIndex).toBe(0);
  });

  it("у исполнителя нет задач — подсказка и сброс вместо пустых колонок, фильтр на месте", async () => {
    setRole(false);
    mockBoard([], 5);
    render(await TaskBoardSection({ params: {} }));
    const t = messages.TasksPage;
    expect(screen.getByText(t.emptyBoardTitle)).toBeTruthy();
    expect(screen.getByRole("status").textContent).toBe("Показано 0 из 5");
    expect(screen.getByRole("link", { name: t.resetFilter }).getAttribute("href")).toBe(
      "/tasks?view=board",
    );
    expect(screen.getByRole("navigation", { name: t.assigneeFilterLabel })).toBeTruthy();
    expect(screen.queryByRole("region", { name: messages.TaskBoard.region })).toBeNull();
  });
});

describe("карточка задачи", () => {
  const open = async () =>
    render(await TaskPage({ params: Promise.resolve({ id: "t1" }) } as never));

  beforeEach(() => {
    vi.mocked(loadTaskCard).mockResolvedValue(card);
    vi.mocked(loadAssigneeOptions).mockResolvedValue([]);
    vi.mocked(loadTaskCases).mockResolvedValue([]);
  });

  const makeCase = () => screen.queryByRole("button", { name: messages.TaskCard.case.create });

  it("«Сделать разбор» — у закрытой задачи без разбора и только с правом", async () => {
    setRole(true);
    await open();
    expect(makeCase()).toBeNull();
    cleanup();

    vi.mocked(loadTaskCard).mockResolvedValue({ ...card, status: "done" });
    await open();
    expect(currentUserCan).toHaveBeenCalledWith("knowledge.edit");
    expect(makeCase()).toBeTruthy();
    cleanup();

    vi.mocked(loadTaskCases).mockResolvedValue([{ id: "e1", title: "Разбор" }]);
    await open();
    expect(makeCase()).toBeNull();
    cleanup();

    setRole(false);
    await open();
    expect(screen.getByRole("link", { name: "Разбор" })).toBeTruthy();
    expect(buttons()).toEqual([]);
  });

  it("можно менять — правка и смена статуса, без объяснений", async () => {
    setRole(true);
    await open();
    expect(buttons().length).toBeGreaterThan(1);
    expect(screen.queryByText(messages.Auth.readOnly)).toBeNull();
  });

  it("только просмотр — кнопок нет, есть объяснение, список людей не запрашивается", async () => {
    setRole(false);
    await open();
    expect(screen.getByRole("heading", { name: TITLE })).toBeTruthy();
    expect(buttons()).toEqual([]);
    expect(screen.getByText(messages.Auth.readOnly)).toBeTruthy();
    expect(loadAssigneeOptions).not.toHaveBeenCalled();
  });
});

describe("бэклог", () => {
  const rows = [{ item: backlogItem, formValues: {} }];
  const editRice = messages.Backlog.editRiceFor.replace("{title}", TITLE);

  it("«Изменить RICE» — только у тех, кто может менять", async () => {
    vi.mocked(loadBacklog).mockResolvedValueOnce({ rows, assignees: [] });
    render(await BacklogSection());
    expect(screen.getByRole("button", { name: editRice })).toBeTruthy();
    cleanup();

    vi.mocked(loadBacklog).mockResolvedValueOnce({ rows, assignees: null });
    render(await BacklogSection());
    expect(screen.getByRole("link", { name: TITLE })).toBeTruthy();
    expect(buttons()).toEqual([]);
  });
});

it("пустые экраны не предлагают создать то, что роль не может", async () => {
  setRole(false);
  mockBoard([]);
  const empty = { items: [], total: 0, query, assignee: null };
  vi.mocked(loadTaskList).mockResolvedValue(empty);
  vi.mocked(loadBacklog).mockResolvedValue({ rows: [], assignees: null });

  render(await TaskBoardSection({ params: {} }));
  render(await TaskListSection({ params: {} }));
  render(await BacklogSection());
  expect(screen.getAllByText(messages.TasksPage.emptyReadOnly)).toHaveLength(2);
  expect(screen.getByText(messages.Backlog.emptyReadOnly)).toBeTruthy();
  expect(screen.queryByText(/Создайте/)).toBeNull();
});
