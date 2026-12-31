import { and, eq, inArray, notInArray, or } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { closeDb, getDb } from "@/lib/db/client";
import { loadLocalEnv } from "@/lib/db/load-env";
import { aiServices } from "@/modules/ai-services/schema";
import {
  getAiServiceCard,
  getAiServices,
  getEnabledAiServiceId,
  runAiService,
} from "@/modules/ai-services/service";
import type { Actor } from "@/modules/auth/permissions";
import { auditLog } from "@/modules/audit/schema";
import { assistantProposals } from "@/modules/proposals/schema";
import { confirmProposal } from "@/modules/proposals/service";
import { tasks } from "@/modules/tasks/schema";
import { AI_SERVICE_IDS, DEMO_SERVICE_RUNS } from "@/seed/demo-ai-services";
import { demoTaskId, MEMBER_IDS } from "@/seed/demo-data";
import { DEMO_PROPOSALS } from "@/seed/demo-proposals";
import { buildEventRows } from "@/seed/seed";
import { seedDemoDataForTests } from "@/seed/test-seed";

// Работает с настоящей базой: pnpm test:db. Перезаписывает демо-данные, как pnpm db:seed.

loadLocalEnv();

const OWNER: Actor = { memberId: MEMBER_IDS.nikita, role: "owner" };
const MEMBER: Actor = { memberId: MEMBER_IDS.artem, role: "member" };
const VIEWER: Actor = { memberId: MEMBER_IDS.denis, role: "viewer" };

const DEMO_EVENT_IDS = [...DEMO_SERVICE_RUNS, ...buildEventRows(new Date())].flatMap(
  ({ id }) => id ?? [],
);

/** Убирает записи журнала, сделанные тестами: запуски и решение по предложению. Seed их не трогает. */
async function reset() {
  await getDb()
    .delete(auditLog)
    .where(
      and(
        or(
          eq(auditLog.entityType, "ai_service"),
          inArray(auditLog.entityId, [demoTaskId(5), DEMO_PROPOSALS[0].id]),
        ),
        notInArray(auditLog.id, DEMO_EVENT_IDS),
      ),
    );
  await seedDemoDataForTests(getDb(), new Date());
}

const runsOf = async (id: string) => (await getAiServiceCard(id))?.runs;

beforeEach(reset);
afterAll(async () => {
  await reset();
  await closeDb();
});

describe("AI-сервисы с настоящей базой", () => {
  it("каталог: счётчики из журнала, фильтр по категории", async () => {
    const { items, total } = await getAiServices(null);
    expect(total).toBe(5);
    expect(Object.fromEntries(items.map(({ id, runs }) => [id, runs]))).toEqual({
      [AI_SERVICE_IDS.summary]: 2,
      [AI_SERVICE_IDS.risks]: 0,
      [AI_SERVICE_IDS.report]: 1,
      [AI_SERVICE_IDS.feedback]: 0,
      [AI_SERVICE_IDS.anomaly]: 0,
    });
    const analytics = await getAiServices("analytics");
    expect(analytics.items.map(({ id }) => id)).toEqual([
      AI_SERVICE_IDS.anomaly,
      AI_SERVICE_IDS.risks,
    ]);
    expect(analytics.total).toBe(5);
  });

  it("запуск: +1 к счётчику и строка сверху истории, задачи и предложения не меняются", async () => {
    const snapshot = async () => [
      await getDb().select().from(tasks).orderBy(tasks.id),
      await getDb().select().from(assistantProposals).orderBy(assistantProposals.id),
    ];
    const before = await snapshot();
    expect(await runAiService(AI_SERVICE_IDS.summary, MEMBER)).toMatchObject({
      outcome: "done",
    });

    const card = await getAiServiceCard(AI_SERVICE_IDS.summary);
    expect(card?.runs).toBe(3);
    expect(card?.history.map(({ actorName, mode }) => [actorName, mode])).toEqual([
      ["Артём", "demo"],
      ["Мария", "demo"],
      ["Алина", "demo"],
    ]);
    expect(await runsOf(AI_SERVICE_IDS.report)).toBe(1);
    expect(await snapshot()).toEqual(before);
  });

  describe("объяснение аномалии", () => {
    const readAll = async () => ({
      tasks: await getDb().select().from(tasks).orderBy(tasks.id),
      proposals: await getDb().select().from(assistantProposals).orderBy(assistantProposals.id),
    });

    it("находит шаг с потерей и предлагает то же, что планировщик, без дубля", async () => {
      const before = await readAll();
      const run = await runAiService(AI_SERVICE_IDS.anomaly, MEMBER);
      if (run.outcome !== "done") throw new Error(run.outcome);

      expect(run.result.summary).toContain("Платежи, конверсия");
      expect(run.result.summary).toContain("до отправки");
      expect(run.result.sections[1].items[0]).toContain("Баг с историей переводов");
      // Такое предложение уже ждёт решения: берётся оно же, с тем же текстом.
      const [{ id, title, reason }] = DEMO_PROPOSALS;
      expect(run.proposals).toMatchObject([{ id, title, reason, status: "pending" }]);

      const after = await readAll();
      expect(after.tasks).toEqual(before.tasks);
      expect(after.proposals).toHaveLength(before.proposals.length);
      expect(await runsOf(AI_SERVICE_IDS.anomaly)).toBe(1);
    });

    it("задача меняется только после подтверждения", async () => {
      const run = await runAiService(AI_SERVICE_IDS.anomaly, MEMBER);
      if (run.outcome !== "done") throw new Error(run.outcome);
      const assignee = async () =>
        (await readAll()).tasks.find(({ id }) => id === demoTaskId(5))?.assigneeId;
      expect(await assignee()).toBe(MEMBER_IDS.artem);
      expect(await confirmProposal(run.proposals[0].id, MEMBER)).toMatchObject({
        status: "confirmed",
      });
      expect(await assignee()).toBe(MEMBER_IDS.nikita);
    });

    it("наблюдателю отказ: ни запуска, ни изменений в предложениях", async () => {
      const before = await readAll();
      expect(await runAiService(AI_SERVICE_IDS.anomaly, VIEWER)).toEqual({ outcome: "forbidden" });
      expect(await readAll()).toEqual(before);
      expect(await runsOf(AI_SERVICE_IDS.anomaly)).toBe(0);
    });

    it("ссылка для баннера есть, только пока сервис включён", async () => {
      expect(await getEnabledAiServiceId("anomaly_explanation")).toBe(AI_SERVICE_IDS.anomaly);
      expect(await getEnabledAiServiceId("feedback_clustering")).toBeNull();
    });
  });

  it("наблюдателю отказ: в журнале ничего", async () => {
    expect(await runAiService(AI_SERVICE_IDS.risks, VIEWER)).toEqual({ outcome: "forbidden" });
    expect(await runsOf(AI_SERVICE_IDS.risks)).toBe(0);
  });

  it("выключенный: причина есть, в журнале ничего", async () => {
    expect(await runAiService(AI_SERVICE_IDS.feedback, OWNER)).toEqual({
      outcome: "disabled",
      reason: "Источник отзывов ещё не подключён.",
    });
    expect(await runsOf(AI_SERVICE_IDS.feedback)).toBe(0);
  });

  it("запуски из приложения переживают повторный seed", async () => {
    await runAiService(AI_SERVICE_IDS.risks, OWNER);
    await seedDemoDataForTests(getDb(), new Date());
    expect(await runsOf(AI_SERVICE_IDS.risks)).toBe(1);
  });

  it("база не даёт выключить сервис без причины", async () => {
    await expect(
      getDb()
        .update(aiServices)
        .set({ status: "disabled" })
        .where(eq(aiServices.id, AI_SERVICE_IDS.risks)),
    ).rejects.toThrow();
  });

  it("удалённого сервиса нет ни в каталоге, ни по ссылке", async () => {
    await getDb()
      .update(aiServices)
      .set({ deletedAt: new Date() })
      .where(eq(aiServices.id, AI_SERVICE_IDS.risks));
    expect((await getAiServices(null)).total).toBe(4);
    expect(await getAiServiceCard(AI_SERVICE_IDS.risks)).toBeNull();
    expect(await runAiService(AI_SERVICE_IDS.risks, OWNER)).toEqual({
      outcome: "not_found",
    });
  });
});
