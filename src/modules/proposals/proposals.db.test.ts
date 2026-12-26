import { randomUUID } from "node:crypto";

import { and, asc, eq, inArray } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { closeDb, getDb } from "@/lib/db/client";
import { loadLocalEnv } from "@/lib/db/load-env";
import type { AssistantSuggestion } from "@/modules/assistant/types";
import type { Actor } from "@/modules/auth/permissions";
import * as auditRepository from "@/modules/audit/repository";
import { auditLog } from "@/modules/audit/schema";
import { assistantProposals } from "@/modules/proposals/schema";
import { confirmProposal, rejectProposal, saveSuggestions } from "@/modules/proposals/service";
import type { StaleReason } from "@/modules/proposals/types";
import { tasks } from "@/modules/tasks/schema";
import { changeTaskStatus, getTaskCard } from "@/modules/tasks/service";
import { teamMembers } from "@/modules/team/schema";

// Работает с настоящей базой: pnpm test:db. Всё, что создаёт, удаляет за собой.

loadLocalEnv();

// Норма у всех 10 ч. У donor 12 ч (перегруз), у receiver 2 ч: после передачи 8 ч и 6 ч.
const [donor, receiver, other, judge] = Array.from({ length: 4 }, () => randomUUID());
const members = [donor, receiver, other, judge];
const [taskId, donorWorkId, receiverWorkId] = Array.from({ length: 3 }, () => randomUUID());

type Reassignment = Extract<AssistantSuggestion, { kind: "reassign_task" }>;
type PriorityRaise = Extract<AssistantSuggestion, { kind: "raise_priority" }>;

const suggestion = (patch: Partial<Reassignment> = {}): Reassignment => ({
  kind: "reassign_task",
  title: "Переназначить задачу",
  reason: "Перегруз",
  task: { id: taskId, title: "Предложения: задача" },
  fromMemberId: donor,
  toMemberId: receiver,
  ...patch,
});

/** Ответ сервиса; отказ по роли здесь — ошибка теста. */
function allowed<T>(result: T | "forbidden"): T {
  if (result === "forbidden") throw new Error("Неожиданный отказ по роли");
  return result;
}

const asMember = (memberId: string): Actor => ({ memberId, role: "member" });
const confirm = async (id: string, by: string) => allowed(await confirmProposal(id, asMember(by)));
const reject = async (id: string, by: string) => allowed(await rejectProposal(id, asMember(by)));
const save = async (items: AssistantSuggestion[], by: string) =>
  allowed(await saveSuggestions(items, asMember(by)));

async function propose(patch?: Partial<Reassignment>): Promise<string> {
  const {
    proposals: [proposal],
  } = await save([suggestion(patch)], judge);
  return proposal.id;
}

const eventsOf = (entityId: string) =>
  getDb()
    .select()
    .from(auditLog)
    .where(eq(auditLog.entityId, entityId))
    .orderBy(asc(auditLog.createdAt));

async function assigneeOf(id: string) {
  const [row] = await getDb().select().from(tasks).where(eq(tasks.id, id));
  return row.assigneeId;
}

const setTask = (id: string, patch: Partial<typeof tasks.$inferInsert>) =>
  getDb().update(tasks).set(patch).where(eq(tasks.id, id));

describe("предложения ассистента с настоящей базой", () => {
  beforeAll(async () => {
    const base = { role: "developer" as const, weeklyCapacityHours: 10 };
    await getDb()
      .insert(teamMembers)
      .values([
        { id: donor, fullName: "Тест Прежний", ...base },
        { id: receiver, fullName: "Тест Новый", ...base },
        { id: other, fullName: "Тест Другой", ...base },
        { id: judge, fullName: "Тест Решающий", ...base },
      ]);
  });

  beforeEach(async () => {
    await getDb()
      .insert(tasks)
      .values([
        { id: taskId, title: "Предложения: задача", assigneeId: donor, estimateHours: 4 },
        { id: donorWorkId, title: "Предложения: занят", assigneeId: donor, estimateHours: 8 },
        {
          id: receiverWorkId,
          title: "Предложения: мелочь",
          assigneeId: receiver,
          estimateHours: 2,
        },
      ]);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    const db = getDb();
    await db.delete(auditLog).where(inArray(auditLog.actorMemberId, members));
    await db.delete(assistantProposals).where(eq(assistantProposals.taskId, taskId));
    await db.delete(tasks).where(inArray(tasks.id, [taskId, donorWorkId, receiverWorkId]));
    await db.update(teamMembers).set({ deletedAt: null }).where(inArray(teamMembers.id, members));
  });

  afterAll(async () => {
    await getDb().delete(teamMembers).where(inArray(teamMembers.id, members));
    await closeDb();
  });

  describe("подтверждение", () => {
    it("переназначает задачу: в журнале автор — ассистент и человек, который подтвердил", async () => {
      const id = await propose();
      const result = await confirm(id, judge);

      expect(result).toMatchObject({
        status: "confirmed",
        staleReason: null,
        decidedByName: "Тест Решающий",
      });
      expect(result?.decidedAt).toBeInstanceOf(Date);
      expect(await assigneeOf(taskId)).toBe(receiver);

      expect(await eventsOf(taskId)).toMatchObject([
        {
          actorType: "assistant",
          actorMemberId: judge,
          action: "updated",
          before: { assigneeId: donor },
          after: { assigneeId: receiver },
        },
      ]);
      expect(await eventsOf(id)).toMatchObject([
        {
          actorType: "human",
          actorMemberId: judge,
          entityType: "assistant_proposal",
          before: { status: "pending" },
          after: { status: "confirmed" },
        },
      ]);

      const card = await getTaskCard(taskId, "2026-12-15");
      expect(card?.history[0]).toMatchObject({ isAssistant: true, actorName: "Тест Решающий" });
    });

    it("повторное подтверждение ничего не делает и не меняет того, кто решил", async () => {
      const id = await propose();
      const first = await confirm(id, judge);
      expect(await confirm(id, other)).toEqual(first);
      expect(await eventsOf(taskId)).toHaveLength(1);
      expect(await eventsOf(id)).toHaveLength(1);
    });

    it("два одновременных подтверждения дают одно изменение", async () => {
      const id = await propose();
      const results = await Promise.all([confirm(id, judge), confirm(id, judge)]);
      expect(results.map((result) => result?.status)).toEqual(["confirmed", "confirmed"]);
      expect(await eventsOf(taskId)).toHaveLength(1);
      expect(await eventsOf(id)).toHaveLength(1);
    });

    it("подтверждение после отказа не выполняет действие", async () => {
      const id = await propose();
      await reject(id, judge);
      expect((await confirm(id, judge))?.status).toBe("rejected");
      expect(await assigneeOf(taskId)).toBe(donor);
    });

    it("если журнал не записался, откатывается всё", async () => {
      const id = await propose();
      const insert = auditRepository.insertAuditEvent;
      // Событие задачи записалось, а событие предложения — нет.
      vi.spyOn(auditRepository, "insertAuditEvent")
        .mockImplementationOnce(insert)
        .mockRejectedValueOnce(new Error("журнал сломан"));
      await expect(confirm(id, judge)).rejects.toThrow("журнал сломан");

      expect(await assigneeOf(taskId)).toBe(donor);
      expect(await eventsOf(taskId)).toHaveLength(0);
      vi.restoreAllMocks();
      // Предложение всё ещё ждёт решения, и его можно подтвердить.
      expect((await confirm(id, judge))?.status).toBe("confirmed");
    });

    it("несуществующее предложение — null", async () => {
      expect(await confirm(randomUUID(), judge)).toBeNull();
      expect(await reject(randomUUID(), judge)).toBeNull();
    });
  });

  it("отклонение: задача не меняется, отказ есть в журнале", async () => {
    const id = await propose();
    const first = await reject(id, judge);
    expect(first).toMatchObject({ status: "rejected", decidedByName: "Тест Решающий" });
    expect(await reject(id, other)).toEqual(first);

    expect(await assigneeOf(taskId)).toBe(donor);
    expect(await eventsOf(taskId)).toHaveLength(0);
    expect(await eventsOf(id)).toMatchObject([
      { actorType: "human", actorMemberId: judge, after: { status: "rejected" } },
    ]);
  });

  describe("наблюдатель", () => {
    const viewer: Actor = { memberId: judge, role: "viewer" };
    const stored = () =>
      getDb().select().from(assistantProposals).where(eq(assistantProposals.taskId, taskId));

    it("решить не может: предложение ждёт, задача и журнал не тронуты", async () => {
      const id = await propose();
      const before = await stored();
      expect(await confirmProposal(id, viewer)).toBe("forbidden");
      expect(await rejectProposal(id, viewer)).toBe("forbidden");
      expect(await stored()).toEqual(before);
      expect(await assigneeOf(taskId)).toBe(donor);
      expect(await eventsOf(taskId)).toHaveLength(0);
      expect(await eventsOf(id)).toHaveLength(0);
    });

    it("его вопрос не сохраняет предложений и не делает чужое устаревшим", async () => {
      expect(await saveSuggestions([suggestion()], viewer)).toBe("forbidden");
      expect(await stored()).toEqual([]);

      await propose();
      const before = await stored();
      const another = suggestion({ toMemberId: other });
      expect(await saveSuggestions([another], viewer)).toBe("forbidden");
      expect(await stored()).toEqual(before);
    });

    it("предложений в ответе нет — это не отказ", async () => {
      expect(await saveSuggestions([], viewer)).toEqual({ proposals: [], pausedAgents: [] });
    });
  });

  describe("состояние изменилось — «устарело», задача не тронута", () => {
    const cases: [StaleReason, () => Promise<unknown>][] = [
      ["task_deleted", () => setTask(taskId, { deletedAt: new Date() })],
      ["assignee_changed", () => setTask(taskId, { assigneeId: other })],
      [
        "task_started",
        () => changeTaskStatus(taskId, "in_progress", { memberId: judge, role: "member" }),
      ],
      [
        "assignee_unavailable",
        () =>
          getDb()
            .update(teamMembers)
            .set({ deletedAt: new Date() })
            .where(eq(teamMembers.id, receiver)),
      ],
      ["overload_resolved", () => setTask(donorWorkId, { estimateHours: 6 })],
      ["would_overload", () => setTask(receiverWorkId, { estimateHours: 7 })],
    ];

    it.each(cases)("%s", async (staleReason, change) => {
      const id = await propose();
      await change();
      const assigneeBefore = await assigneeOf(taskId);

      const result = await confirm(id, judge);

      expect(result).toMatchObject({ status: "stale", staleReason });
      expect(await assigneeOf(taskId)).toBe(assigneeBefore);
      const assistantEvents = await getDb()
        .select()
        .from(auditLog)
        .where(and(eq(auditLog.entityId, taskId), eq(auditLog.actorType, "assistant")));
      expect(assistantEvents).toHaveLength(0);
      expect(await eventsOf(id)).toMatchObject([{ after: { status: "stale", staleReason } }]);
    });

    it("ровно 100% у нового исполнителя — ещё можно", async () => {
      const id = await propose();
      await setTask(receiverWorkId, { estimateHours: 6 });
      expect((await confirm(id, judge))?.status).toBe("confirmed");
    });
  });

  describe("сохранение", () => {
    it("повторный вопрос не создаёт дубль, но обновляет текст", async () => {
      const id = await propose();
      const {
        proposals: [again],
      } = await save([suggestion({ reason: "Новые цифры" })], judge);
      expect(again).toMatchObject({ id, status: "pending", reason: "Новые цифры" });
    });

    it("одновременные вопросы дают одно предложение", async () => {
      const ids = await Promise.all([propose(), propose(), propose()]);
      expect(new Set(ids).size).toBe(1);
    });

    it("после отказа появляется новое предложение, старое остаётся отклонённым", async () => {
      const id = await propose();
      await reject(id, judge);
      const next = await propose();
      expect(next).not.toBe(id);
      expect((await reject(id, judge))?.status).toBe("rejected");
    });

    it("другое предложение по той же задаче делает прежнее устаревшим", async () => {
      const id = await propose();
      const next = await propose({ toMemberId: other });
      expect(next).not.toBe(id);
      expect(await confirm(id, judge)).toMatchObject({
        status: "stale",
        staleReason: "superseded",
      });
      expect(await assigneeOf(taskId)).toBe(donor);
    });
  });

  describe("поднять приоритет", () => {
    const raise: PriorityRaise = {
      kind: "raise_priority",
      title: "Поднять приоритет",
      reason: "Конверсия упала",
      task: { id: taskId, title: "Предложения: задача" },
      fromImpact: 1,
      toImpact: 2,
    };

    async function proposeRaise(): Promise<string> {
      const { proposals } = await save([raise], judge);
      return proposals[0].id;
    }

    async function impactOf(id: string) {
      const [row] = await getDb().select().from(tasks).where(eq(tasks.id, id));
      return row.riceImpact;
    }

    beforeEach(() => setTask(taskId, { riceImpact: 1 }));

    it("подтверждение меняет влияние; в журнале ассистент и человек; повтор безопасен", async () => {
      const id = await proposeRaise();
      const first = await confirm(id, judge);
      expect(first).toMatchObject({ status: "confirmed", decidedByName: "Тест Решающий" });
      expect(await confirm(id, other)).toEqual(first);

      expect(await impactOf(taskId)).toBe(2);
      expect(await eventsOf(taskId)).toMatchObject([
        {
          actorType: "assistant",
          actorMemberId: judge,
          before: { riceImpact: 1 },
          after: { riceImpact: 2 },
        },
      ]);
    });

    it("отказ задачу не меняет; тот же вопрос не создаёт дубль, пока предложение ждёт", async () => {
      const id = await proposeRaise();
      expect(await proposeRaise()).toBe(id);
      expect((await reject(id, judge))?.status).toBe("rejected");
      expect(await impactOf(taskId)).toBe(1);
      expect(await proposeRaise()).not.toBe(id);
    });

    it("не мешает предложению переназначить ту же задачу", async () => {
      const raiseId = await proposeRaise();
      const reassignId = await propose();
      expect((await confirm(reassignId, judge))?.status).toBe("confirmed");
      expect((await confirm(raiseId, judge))?.status).toBe("confirmed");
    });

    it.each([
      ["task_deleted", { deletedAt: new Date() }],
      ["task_started", { status: "in_progress" }],
      ["priority_changed", { riceImpact: 3 }],
    ] as const)("устарело: %s", async (staleReason, patch) => {
      const id = await proposeRaise();
      await setTask(taskId, patch);
      const before = await impactOf(taskId);
      expect(await confirm(id, judge)).toMatchObject({ status: "stale", staleReason });
      expect(await impactOf(taskId)).toBe(before);
      expect(await eventsOf(taskId)).toHaveLength(0);
    });
  });
});
