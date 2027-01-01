import { eq, inArray, like } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { closeDb, getDb } from "@/lib/db/client";
import { loadLocalEnv } from "@/lib/db/load-env";
import * as auditRepository from "@/modules/audit/repository";
import { auditLog } from "@/modules/audit/schema";
import type { Actor } from "@/modules/auth/permissions";
import type { CaseInput } from "@/modules/knowledge/anomaly-case-service";
import { knowledgeEntries, knowledgeLinks } from "@/modules/knowledge/schema";
import {
  addKnowledgeLink,
  getKnowledgeEntryCard,
  removeKnowledgeLink,
} from "@/modules/knowledge/service";
import { createTaskCase, getTaskCases } from "@/modules/knowledge/task-case-service";
import { tasks } from "@/modules/tasks/schema";
import { changeTaskStatus, createTask } from "@/modules/tasks/service";
import { demoTaskId, MEMBER_IDS } from "@/seed/demo-data";
import { KNOWLEDGE_IDS } from "@/seed/demo-knowledge";
import { seedDemoDataForTests } from "@/seed/test-seed";

// Работает с настоящей базой: pnpm test:db. Перезаписывает демо-данные, как pnpm db:seed.

// Журнал настоящий, но его можно «сломать», чтобы проверить откат.
vi.mock("@/modules/audit/repository", async (importOriginal) => {
  const actual = await importOriginal<typeof auditRepository>();
  return { ...actual, insertAuditEvent: vi.fn(actual.insertAuditEvent) };
});

loadLocalEnv();

const MARIA: Actor = { memberId: MEMBER_IDS.maria, role: "member" };
const TITLE = "Проверка разбора задачи";
/** «Сравнить конкурентов»: закрыта, и на ней уже основано исследование. */
const DONE = demoTaskId(11);
const INPUT: CaseInput = {
  title: TITLE,
  type: "case",
  problem: "Не знали, чем отличаемся",
  actions: "Сравнили",
  result: null,
};

const saved = () =>
  getDb()
    .select({ id: knowledgeEntries.id })
    .from(knowledgeEntries)
    .where(like(knowledgeEntries.title, `${TITLE}%`));

async function clear() {
  const ids = (await saved()).map(({ id }) => id);
  await getDb().delete(knowledgeLinks).where(inArray(knowledgeLinks.sourceEntryId, ids));
  await getDb().delete(knowledgeEntries).where(inArray(knowledgeEntries.id, ids));
  await getDb().delete(tasks).where(eq(tasks.title, TITLE));
}

/** Своя закрытая задача: смена статуса демо-задачи навсегда осталась бы в журнале (ADR 0004). */
async function createDoneTask(): Promise<string> {
  const empty = { assigneeId: null, estimateHours: null, dueDate: null };
  const rice = { riceReach: null, riceImpact: null, riceConfidence: null, riceEffort: null };
  const result = await createTask({ title: TITLE, status: "done", ...empty, ...rice }, MARIA);
  if (!result.success) throw new Error("не удалось создать задачу для теста");
  return result.task.id;
}

async function create(taskId = DONE): Promise<string> {
  const result = await createTaskCase(taskId, INPUT, MARIA);
  if (result.status !== "created") throw new Error(result.status);
  return result.id;
}

beforeEach(async () => {
  await clear();
  await seedDemoDataForTests(getDb(), new Date());
});
afterAll(async () => {
  await clear();
  await closeDb();
});

it("сохраняет разбор, связь с задачей и оба события журнала", async () => {
  // Исследование тоже «Основано на» этой задаче, но это не разбор.
  expect(await getTaskCases(DONE)).toEqual([]);
  const id = await create();
  expect(await getTaskCases(DONE)).toEqual([{ id, title: TITLE }]);

  const card = await getKnowledgeEntryCard(id);
  expect(card).toMatchObject({ problem: INPUT.problem, authorId: MARIA.memberId });
  expect(card?.links).toMatchObject([
    { type: "based_on", direction: "out", object: { kind: "task", id: DONE } },
  ]);
  const events = await getDb()
    .select()
    .from(auditLog)
    .where(inArray(auditLog.entityId, [id, card?.links[0].id ?? ""]));
  expect(events.map(({ entityType }) => entityType).sort()).toEqual([
    "knowledge_entry",
    "knowledge_link",
  ]);
  for (const event of events) {
    expect(event).toMatchObject({ actorType: "human", actorMemberId: MARIA.memberId });
  }
});

describe("у задачи один разбор", () => {
  it("два одновременных нажатия создают один, второе узнаёт, что он уже есть", async () => {
    const press = () => createTaskCase(DONE, INPUT, MARIA);
    const results = await Promise.all([press(), press()]);
    expect(results.map(({ status }) => status).sort()).toEqual(["created", "exists"]);
    expect(await saved()).toHaveLength(1);
  });

  it("связь убрали — можно сделать новый", async () => {
    const id = await create();
    const card = await getKnowledgeEntryCard(id);
    await removeKnowledgeLink(id, card?.links[0].id ?? "", MARIA);
    expect(await getTaskCases(DONE)).toEqual([]);
    expect(await create()).not.toBe(id);
  });

  it("разбор, связанный вручную, тоже считается; связь другого типа — нет", async () => {
    const target = { kind: "task", id: DONE } as const;
    await addKnowledgeLink(KNOWLEDGE_IDS.caseMockups, { type: "affects", target }, MARIA);
    expect(await getTaskCases(DONE)).toEqual([]);
    await addKnowledgeLink(KNOWLEDGE_IDS.caseMockups, { type: "based_on", target }, MARIA);
    expect(await getTaskCases(DONE)).toMatchObject([{ id: KNOWLEDGE_IDS.caseMockups }]);
    expect(await createTaskCase(DONE, INPUT, MARIA)).toEqual({ status: "exists" });
  });

  it("задачу вернули в работу — ссылка на разбор остаётся", async () => {
    const taskId = await createDoneTask();
    const id = await create(taskId);
    await changeTaskStatus(taskId, "in_progress", MARIA);
    expect(await getTaskCases(taskId)).toMatchObject([{ id }]);
  });
});

describe("отказы ничего не сохраняют", () => {
  it.each([
    ["задача не закрыта", demoTaskId(1), MARIA, "not_done"],
    ["задачи нет", "b0000000-0000-4000-8000-00000000ffff", MARIA, "not_found"],
    ["наблюдатель", DONE, { ...MARIA, role: "viewer" }, "forbidden"],
  ] as const)("%s", async (_name, taskId, actor, status) => {
    expect(await createTaskCase(taskId, INPUT, actor)).toEqual({ status });
    expect(await saved()).toEqual([]);
  });

  it("событие связи не записалось — нет и самой записи", async () => {
    const countEvents = () => getDb().$count(auditLog);
    const before = await countEvents();
    const actual = vi.mocked(auditRepository.insertAuditEvent).getMockImplementation();
    vi.mocked(auditRepository.insertAuditEvent)
      .mockImplementationOnce(actual!)
      .mockRejectedValueOnce(new Error("журнал"));
    await expect(createTaskCase(DONE, INPUT, MARIA)).rejects.toThrow("журнал");
    expect(await saved()).toEqual([]);
    expect(await countEvents()).toBe(before);
  });
});
