import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Actor } from "@/modules/auth/permissions";
import { listEntityHistory, recordAuditEvent } from "@/modules/audit/service";
import type { CreateTaskInput } from "@/modules/tasks/create-task-schema";
import {
  findTaskForUpdate,
  findTaskWithAssignee,
  insertTask,
  listTasksWithAssignee,
  updateTaskFields,
} from "@/modules/tasks/repository";
import type { Task } from "@/modules/tasks/schema";
import {
  changeTaskStatus,
  createTask,
  getBacklog,
  getTaskBoard,
  getTaskCard,
  updateTask,
} from "@/modules/tasks/service";
import { findActiveTeamMember, listTeamMembers } from "@/modules/team/repository";
import type { TeamMember } from "@/modules/team/schema";
import type { AuditLogRow } from "@/modules/audit/schema";

// База подменена: проверяем только, что и в каком порядке делает сервис.
// Настоящая запись в базу — в tasks.db.test.ts.

const fakeTx = { name: "транзакция" };

vi.mock("@/lib/db/client", () => ({
  withTransaction: vi.fn((work: (tx: unknown) => Promise<unknown>) => work(fakeTx)),
}));
vi.mock("@/modules/tasks/repository", () => ({
  listTasksWithAssignee: vi.fn(),
  insertTask: vi.fn(),
  findTaskWithAssignee: vi.fn(),
  findTaskForUpdate: vi.fn(),
  updateTaskFields: vi.fn(),
}));
vi.mock("@/modules/team/repository", () => ({
  findActiveTeamMember: vi.fn(),
  listTeamMembers: vi.fn(),
}));
vi.mock("@/modules/audit/service", () => ({
  recordAuditEvent: vi.fn(),
  listEntityHistory: vi.fn(),
}));

const actorMemberId = "a0000000-0000-4000-8000-000000000001";
const actor: Actor = { memberId: actorMemberId, role: "member" };
const viewer: Actor = { memberId: actorMemberId, role: "viewer" };
const assigneeId = "a0000000-0000-4000-8000-000000000002";

const input: CreateTaskInput = {
  title: "Упростить экран оплаты",
  assigneeId,
  estimateHours: 12,
  dueDate: "2026-12-20",
  status: "todo",
  riceReach: 2000,
  riceImpact: 2,
  riceConfidence: 80,
  riceEffort: 1,
};

const createdTask: Task = {
  ...input,
  id: "c0000000-0000-4000-8000-000000000001",
  createdAt: new Date("2026-12-05T10:00:00Z"),
  updatedAt: new Date("2026-12-05T10:00:00Z"),
  deletedAt: null,
};

describe("createTask", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(findActiveTeamMember).mockResolvedValue({ id: assigneeId } as TeamMember);
    vi.mocked(insertTask).mockResolvedValue(createdTask);
  });

  it("пишет задачу и событие «создано» от человека в одной транзакции", async () => {
    const result = await createTask(input, actor);

    expect(result).toEqual({ success: true, task: createdTask });
    expect(insertTask).toHaveBeenCalledWith(fakeTx, input);
    expect(recordAuditEvent).toHaveBeenCalledWith(
      {
        actorType: "human",
        actorMemberId,
        action: "created",
        entityType: "task",
        entityId: createdTask.id,
        before: null,
        after: {
          title: "Упростить экран оплаты",
          assigneeId,
          estimateHours: 12,
          status: "todo",
          dueDate: "2026-12-20",
          riceReach: 2000,
          riceImpact: 2,
          riceConfidence: 80,
          riceEffort: 1,
        },
      },
      fakeTx,
    );
  });

  it("без исполнителя не проверяет команду и всё равно пишет событие", async () => {
    await createTask({ ...input, assigneeId: null }, actor);

    expect(findActiveTeamMember).not.toHaveBeenCalled();
    expect(recordAuditEvent).toHaveBeenCalledOnce();
  });

  it("исполнителя нет в команде — ошибка у поля, ничего не записано", async () => {
    vi.mocked(findActiveTeamMember).mockResolvedValue(undefined);

    const result = await createTask(input, actor);

    expect(result).toEqual({
      success: false,
      fieldErrors: { assigneeId: "Этого человека нет в команде. Выберите другого исполнителя" },
    });
    expect(insertTask).not.toHaveBeenCalled();
    expect(recordAuditEvent).not.toHaveBeenCalled();
  });

  it("наблюдатель — отказ до транзакции, ничего не записано", async () => {
    expect(await createTask(input, viewer)).toEqual({ success: false, forbidden: true });
    expect(findActiveTeamMember).not.toHaveBeenCalled();
    expect(insertTask).not.toHaveBeenCalled();
    expect(recordAuditEvent).not.toHaveBeenCalled();
  });

  it("если журнал не записался, ошибка не глотается — транзакция откатится", async () => {
    vi.mocked(recordAuditEvent).mockRejectedValue(new Error("журнал недоступен"));

    await expect(createTask(input, actor)).rejects.toThrow("журнал недоступен");
  });
});

describe("getTaskBoard", () => {
  const row = (title: string, overrides: Partial<Task> = {}) => ({
    ...createdTask,
    id: title,
    title,
    assigneeName: null,
    ...overrides,
  });

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(listTasksWithAssignee).mockResolvedValue([
      row("Позже", { status: "review", dueDate: "2026-12-20" }),
      row("Просрочена", { status: "review", dueDate: "2026-12-01" }),
      row("Готова", { status: "done" }),
    ]);
  });

  it("раскладывает задачи из базы по колонкам, внутри — по сроку", async () => {
    const board = await getTaskBoard({ sort: "due", today: "2026-12-05" });

    expect(board.total).toBe(3);
    expect(board.columns.map((c) => [c.status, c.items.map((i) => i.title)])).toEqual([
      ["todo", []],
      ["in_progress", []],
      ["review", ["Просрочена", "Позже"]],
      ["done", ["Готова"]],
    ]);
    expect(board.columns[2].items[0].displayStatus).toBe("overdue");
  });

  it("по исполнителю: только его задачи, колонок по-прежнему четыре, total — без фильтра", async () => {
    vi.mocked(listTasksWithAssignee).mockResolvedValue([
      row("Алины", { status: "review", assigneeId: "alina" }),
      row("Артёма", { status: "review", assigneeId: "artem" }),
      row("Ничья", { status: "todo", assigneeId: null }),
    ]);
    const board = await getTaskBoard({ sort: "due", today: "2026-12-05", assigneeId: "alina" });

    expect(board.total).toBe(3);
    expect(board.columns.map((c) => c.items.map((i) => i.title))).toEqual([[], [], ["Алины"], []]);
  });
});

describe("getBacklog", () => {
  const row = (title: string, riceReach: number | null, overrides: Partial<Task> = {}) => ({
    ...createdTask,
    id: title,
    title,
    status: "todo" as const,
    riceReach,
    riceImpact: 1,
    riceConfidence: 100,
    riceEffort: 1,
    assigneeName: null,
    ...overrides,
  });

  beforeEach(() => vi.clearAllMocks());

  it("берёт задачи из базы и ставит «К выполнению» в очередь по RICE", async () => {
    vi.mocked(listTasksWithAssignee).mockResolvedValue([
      row("Мало", 10),
      row("В работе", 999, { status: "in_progress" }),
      row("Много", 500),
    ]);

    const backlog = await getBacklog();

    expect(backlog.map((i) => [i.rank, i.title])).toEqual([
      [1, "Много"],
      [2, "Мало"],
    ]);
  });

  it("пересчитывает порядок при каждом запросе: после правки RICE очередь другая", async () => {
    vi.mocked(listTasksWithAssignee).mockResolvedValueOnce([row("А", 100), row("Б", 50)]);
    vi.mocked(listTasksWithAssignee).mockResolvedValueOnce([row("А", 100), row("Б", 5000)]);

    const first = await getBacklog();
    const second = await getBacklog();

    expect(first.map((i) => i.title)).toEqual(["А", "Б"]);
    expect(second.map((i) => i.title)).toEqual(["Б", "А"]);
  });
});

describe("getTaskCard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(listTeamMembers).mockResolvedValue([
      { id: assigneeId, fullName: "Алина" } as TeamMember,
    ]);
  });

  it("задачи нет — null, историю не читает", async () => {
    vi.mocked(findTaskWithAssignee).mockResolvedValue(undefined);

    expect(await getTaskCard(createdTask.id, "2026-12-05")).toBeNull();
    expect(listEntityHistory).not.toHaveBeenCalled();
  });

  it("собирает статус для экрана, разбивку RICE и историю этой задачи", async () => {
    vi.mocked(findTaskWithAssignee).mockResolvedValue({
      ...createdTask,
      dueDate: "2026-12-01",
      assigneeName: "Алина",
    });
    vi.mocked(listEntityHistory).mockResolvedValue([
      {
        id: "e0000000-0000-4000-8000-000000000001",
        createdAt: new Date("2026-12-04T10:00:00Z"),
        actorType: "assistant",
        actorMemberId,
        agentId: null,
        actorName: "Никита",
        action: "updated",
        entityType: "task",
        entityId: createdTask.id,
        before: { assigneeId: null },
        after: { assigneeId },
      },
    ]);

    const card = await getTaskCard(createdTask.id, "2026-12-05");

    expect(listEntityHistory).toHaveBeenCalledWith("task", createdTask.id);
    expect(card).toMatchObject({
      title: "Упростить экран оплаты",
      assigneeName: "Алина",
      // Срок вчера, задача не готова.
      displayStatus: "overdue",
      rice: { reach: 2000, impact: 2, confidence: 80, effort: 1, score: 3200 },
      history: [
        {
          actorName: "Никита",
          isAssistant: true,
          changes: [{ label: "Исполнитель", before: "Не назначен", after: "Алина" }],
        },
      ],
    });
  });
});

describe("updateTask и changeTaskStatus", () => {
  const otherAssigneeId = "a0000000-0000-4000-8000-000000000003";

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(findTaskForUpdate).mockResolvedValue(createdTask);
    vi.mocked(findActiveTeamMember).mockResolvedValue({ id: otherAssigneeId } as TeamMember);
    // Прошлые тесты могли заставить журнал падать: возвращаем обычное поведение.
    vi.mocked(recordAuditEvent).mockResolvedValue({} as AuditLogRow);
  });

  it("пишет «изменено» только с изменившимися полями, в той же транзакции", async () => {
    const result = await updateTask(
      createdTask.id,
      { ...input, estimateHours: 16, dueDate: null },
      actor,
    );

    expect(result).toEqual({ success: true });
    expect(findTaskForUpdate).toHaveBeenCalledWith(fakeTx, createdTask.id);
    expect(updateTaskFields).toHaveBeenCalledWith(fakeTx, createdTask.id, {
      estimateHours: 16,
      dueDate: null,
    });
    expect(recordAuditEvent).toHaveBeenCalledWith(
      {
        actorType: "human",
        actorMemberId,
        action: "updated",
        entityType: "task",
        entityId: createdTask.id,
        before: { estimateHours: 12, dueDate: "2026-12-20" },
        after: { estimateHours: 16, dueDate: null },
      },
      fakeTx,
    );
  });

  it("ничего не изменилось — ошибка, в базу ничего не пишется", async () => {
    const result = await updateTask(createdTask.id, input, actor);

    expect(result).toEqual({ success: false, formError: "Нет изменений, сохранять нечего" });
    expect(updateTaskFields).not.toHaveBeenCalled();
    expect(recordAuditEvent).not.toHaveBeenCalled();
  });

  it("задачи нет — notFound", async () => {
    vi.mocked(findTaskForUpdate).mockResolvedValue(undefined);

    expect(await updateTask(createdTask.id, input, actor)).toEqual({
      success: false,
      notFound: true,
    });
    expect(recordAuditEvent).not.toHaveBeenCalled();
  });

  it("новый исполнитель не из команды — ошибка у поля", async () => {
    vi.mocked(findActiveTeamMember).mockResolvedValue(undefined);

    const result = await updateTask(
      createdTask.id,
      { ...input, assigneeId: otherAssigneeId },
      actor,
    );

    expect(result).toEqual({
      success: false,
      fieldErrors: { assigneeId: "Этого человека нет в команде. Выберите другого исполнителя" },
    });
    expect(updateTaskFields).not.toHaveBeenCalled();
  });

  it("прежнего исполнителя, которого уже удалили из команды, не проверяет", async () => {
    vi.mocked(findActiveTeamMember).mockResolvedValue(undefined);

    const result = await updateTask(createdTask.id, { ...input, title: "Новое" }, actor);

    expect(result).toEqual({ success: true });
    expect(findActiveTeamMember).not.toHaveBeenCalled();
  });

  it("наблюдатель не правит и не меняет статус: отказ, задачу даже не читаем", async () => {
    const forbidden = { success: false, forbidden: true };
    expect(await updateTask(createdTask.id, { ...input, title: "Новое" }, viewer)).toEqual(
      forbidden,
    );
    expect(await changeTaskStatus(createdTask.id, "done", viewer)).toEqual(forbidden);
    expect(findTaskForUpdate).not.toHaveBeenCalled();
    expect(updateTaskFields).not.toHaveBeenCalled();
    expect(recordAuditEvent).not.toHaveBeenCalled();
  });

  it("смена статуса пишет только статус", async () => {
    await changeTaskStatus(createdTask.id, "review", actor);

    expect(updateTaskFields).toHaveBeenCalledWith(fakeTx, createdTask.id, { status: "review" });
    expect(recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({ before: { status: "todo" }, after: { status: "review" } }),
      fakeTx,
    );
  });

  it("тот же статус — ошибка «нет изменений»", async () => {
    expect(await changeTaskStatus(createdTask.id, "todo", actor)).toEqual({
      success: false,
      formError: "Нет изменений, сохранять нечего",
    });
  });

  it("если журнал не записался, ошибка не глотается — транзакция откатится", async () => {
    vi.mocked(recordAuditEvent).mockRejectedValue(new Error("журнал недоступен"));

    await expect(changeTaskStatus(createdTask.id, "done", actor)).rejects.toThrow(
      "журнал недоступен",
    );
  });
});
