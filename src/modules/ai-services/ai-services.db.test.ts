import { and, eq, notInArray } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { closeDb, getDb } from "@/lib/db/client";
import { loadLocalEnv } from "@/lib/db/load-env";
import { aiServices } from "@/modules/ai-services/schema";
import { getAiServiceCard, getAiServices, runAiService } from "@/modules/ai-services/service";
import type { Actor } from "@/modules/auth/permissions";
import { auditLog } from "@/modules/audit/schema";
import { assistantProposals } from "@/modules/proposals/schema";
import { tasks } from "@/modules/tasks/schema";
import { AI_SERVICE_IDS, DEMO_SERVICE_RUNS } from "@/seed/demo-ai-services";
import { MEMBER_IDS } from "@/seed/demo-data";
import { seedDemoDataForTests } from "@/seed/test-seed";

// Работает с настоящей базой: pnpm test:db. Перезаписывает демо-данные, как pnpm db:seed.

loadLocalEnv();

const OWNER: Actor = { memberId: MEMBER_IDS.nikita, role: "owner" };
const MEMBER: Actor = { memberId: MEMBER_IDS.artem, role: "member" };
const VIEWER: Actor = { memberId: MEMBER_IDS.denis, role: "viewer" };

/** Убирает запуски, сделанные тестами: seed их нарочно не трогает. */
async function reset() {
  await getDb()
    .delete(auditLog)
    .where(
      and(
        eq(auditLog.entityType, "ai_service"),
        notInArray(
          auditLog.id,
          DEMO_SERVICE_RUNS.map(({ id }) => id),
        ),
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
    expect(total).toBe(4);
    expect(Object.fromEntries(items.map(({ id, runs }) => [id, runs]))).toEqual({
      [AI_SERVICE_IDS.summary]: 2,
      [AI_SERVICE_IDS.risks]: 0,
      [AI_SERVICE_IDS.report]: 1,
      [AI_SERVICE_IDS.feedback]: 0,
    });
    const analytics = await getAiServices("analytics");
    expect(analytics.items.map(({ id }) => id)).toEqual([AI_SERVICE_IDS.risks]);
    expect(analytics.total).toBe(4);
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
    expect((await getAiServices(null)).total).toBe(3);
    expect(await getAiServiceCard(AI_SERVICE_IDS.risks)).toBeNull();
    expect(await runAiService(AI_SERVICE_IDS.risks, OWNER)).toEqual({
      outcome: "not_found",
    });
  });
});
