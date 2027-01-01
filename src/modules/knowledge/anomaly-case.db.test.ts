import { and, eq, isNotNull } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { shiftIsoDate, toLocalIsoDate } from "@/lib/date";
import { closeDb, getDb } from "@/lib/db/client";
import { loadLocalEnv } from "@/lib/db/load-env";
import * as auditRepository from "@/modules/audit/repository";
import { auditLog } from "@/modules/audit/schema";
import type { Actor } from "@/modules/auth/permissions";
import { toAnomalyKey } from "@/modules/knowledge/anomaly-case";
import {
  createAnomalyCase,
  findAnomalyCases,
  type CaseInput,
} from "@/modules/knowledge/anomaly-case-service";
import { knowledgeEntries } from "@/modules/knowledge/schema";
import { getKnowledgeEntryCard, updateKnowledgeEntry } from "@/modules/knowledge/service";
import { getMetricChecks } from "@/modules/metrics/service";
import type { AnomalyRef } from "@/modules/metrics/types";
import { MEMBER_IDS } from "@/seed/demo-data";
import { seedDemoDataForTests } from "@/seed/test-seed";

// Работает с настоящей базой: pnpm test:db. Перезаписывает демо-данные, как pnpm db:seed.

// Журнал настоящий, но его можно один раз «сломать», чтобы проверить откат.
vi.mock("@/modules/audit/repository", async (importOriginal) => {
  const actual = await importOriginal<typeof auditRepository>();
  return { ...actual, insertAuditEvent: vi.fn(actual.insertAuditEvent) };
});

loadLocalEnv();

const MARIA: Actor = { memberId: MEMBER_IDS.maria, role: "member" };
const INPUT: CaseInput = {
  title: "Разбор: конверсия платежей",
  type: "case",
  problem: "Упала",
  actions: null,
  result: null,
};

/** Аномалия из демо-метрик: та же, что в баннере. */
async function demoAnomaly(): Promise<AnomalyRef> {
  const checks = await getMetricChecks(toLocalIsoDate(new Date()));
  const [{ product, key, day }] = checks.filter(({ isAnomaly }) => isAnomaly);
  return { product, key, day };
}

const saved = () =>
  getDb().select().from(knowledgeEntries).where(isNotNull(knowledgeEntries.anomalyDay));

const clear = () => getDb().delete(knowledgeEntries).where(isNotNull(knowledgeEntries.anomalyDay));

async function create(anomaly: AnomalyRef, actor = MARIA): Promise<string> {
  const result = await createAnomalyCase(anomaly, INPUT, actor);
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

it("сохраняет разбор с его аномалией: она видна на странице, по ней находится запись", async () => {
  const anomaly = await demoAnomaly();
  expect(anomaly).toMatchObject({ product: "payments", key: "conversion" });
  expect(await findAnomalyCases([anomaly])).toEqual(new Map());

  const id = await create(anomaly);
  expect(await getKnowledgeEntryCard(id)).toMatchObject({
    type: "case",
    problem: "Упала",
    anomaly,
    authorId: MARIA.memberId,
  });
  const other: AnomalyRef = { ...anomaly, key: "failed" };
  expect(await findAnomalyCases([other, anomaly])).toEqual(new Map([[toAnomalyKey(anomaly), id]]));

  const [event] = await getDb()
    .select()
    .from(auditLog)
    .where(and(eq(auditLog.entityId, id), eq(auditLog.action, "created")));
  expect(event).toMatchObject({
    actorType: "human",
    actorMemberId: MARIA.memberId,
    after: {
      title: INPUT.title,
      anomalyProduct: "payments",
      anomalyMetric: "conversion",
      anomalyDay: anomaly.day,
    },
  });
});

it("правка и повторный db:seed аномалию не теряют", async () => {
  const anomaly = await demoAnomaly();
  const id = await create(anomaly);
  const edited = { ...INPUT, actions: "Откатили", result: "Вернулась" };
  expect(await updateKnowledgeEntry(id, edited, MARIA)).toBe("updated");
  await seedDemoDataForTests(getDb(), new Date());
  expect(await getKnowledgeEntryCard(id)).toMatchObject({ actions: "Откатили", anomaly });
});

describe("одна аномалия — один разбор", () => {
  it("два одновременных нажатия создают один, второе узнаёт, что он уже есть", async () => {
    const anomaly = await demoAnomaly();
    const press = () => createAnomalyCase(anomaly, INPUT, MARIA);
    const results = await Promise.all([press(), press()]);
    expect(results.map(({ status }) => status).sort()).toEqual(["created", "exists"]);
    expect(await saved()).toHaveLength(1);
  });

  it("удалённый разбор новому не мешает", async () => {
    const anomaly = await demoAnomaly();
    const id = await create(anomaly);
    await getDb()
      .update(knowledgeEntries)
      .set({ deletedAt: new Date() })
      .where(eq(knowledgeEntries.id, id));
    expect(await findAnomalyCases([anomaly])).toEqual(new Map());
    expect(await create(anomaly)).not.toBe(id);
  });
});

describe("отказы ничего не сохраняют", () => {
  it("аномалии не было: другой день, другая метрика, сегодня", async () => {
    const anomaly = await demoAnomaly();
    for (const wrong of [
      { ...anomaly, day: shiftIsoDate(anomaly.day, -70) },
      { ...anomaly, product: "transfers" as const },
      { ...anomaly, key: "fastCredited" as const },
      { ...anomaly, day: toLocalIsoDate(new Date()) },
    ]) {
      expect(await createAnomalyCase(wrong, INPUT, MARIA)).toEqual({ status: "not_anomaly" });
    }
    expect(await saved()).toEqual([]);
  });

  it("наблюдатель", async () => {
    const viewer: Actor = { ...MARIA, role: "viewer" };
    expect(await createAnomalyCase(await demoAnomaly(), INPUT, viewer)).toEqual({
      status: "forbidden",
    });
    expect(await saved()).toEqual([]);
  });

  it("журнал не записался", async () => {
    const anomaly = await demoAnomaly();
    vi.mocked(auditRepository.insertAuditEvent).mockRejectedValueOnce(new Error("журнал"));
    await expect(createAnomalyCase(anomaly, INPUT, MARIA)).rejects.toThrow("журнал");
    expect(await saved()).toEqual([]);
  });

  it("база не принимает аномалию без дня и у обычной записи", async () => {
    const base = { title: "Запись", authorId: MARIA.memberId };
    const ref = { anomalyProduct: "payments", anomalyMetric: "conversion" } as const;
    const insert = (row: typeof knowledgeEntries.$inferInsert) =>
      getDb().insert(knowledgeEntries).values(row);
    await expect(insert({ ...base, ...ref, type: "case", problem: "Текст" })).rejects.toThrow();
    await expect(
      insert({ ...base, ...ref, anomalyDay: "2026-12-14", type: "decision", body: "Текст" }),
    ).rejects.toThrow();
  });
});
