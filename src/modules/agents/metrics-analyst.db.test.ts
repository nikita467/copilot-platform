import { and, eq, gte, like, sql } from "drizzle-orm";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { shiftIsoDate } from "@/lib/date";
import { closeDb, getDb } from "@/lib/db/client";
import { loadLocalEnv } from "@/lib/db/load-env";
import { runMetricsCheck } from "@/modules/agents/metrics-analyst";
import { getAgentCard, setAgentStatus } from "@/modules/agents/service";
import type { Actor } from "@/modules/auth/permissions";
import { auditLog } from "@/modules/audit/schema";
import { productDailyStats } from "@/modules/metrics/schema";
import { notifications } from "@/modules/notifications/schema";
import { markAllNotificationsRead } from "@/modules/notifications/service";
import * as proposalsRepository from "@/modules/proposals/repository";
import { assistantProposals } from "@/modules/proposals/schema";
import { confirmProposal, rejectProposal } from "@/modules/proposals/service";
import { tasks } from "@/modules/tasks/schema";
import { AGENT_IDS } from "@/seed/demo-agents";
import { demoTaskId, MEMBER_IDS } from "@/seed/demo-data";
import { seedDemoDataForTests } from "@/seed/test-seed";

// Работает с настоящей базой: pnpm test:db. Перезаписывает демо-данные, как pnpm db:seed.

loadLocalEnv();

const NOW = new Date(2026, 11, 15, 12);
const NEXT_WEEK = "2026-12-14";
const WEEK_LATER = new Date(2026, 11, 22, 12);
const BUG = demoTaskId(6);

const OWNER: Actor = { memberId: MEMBER_IDS.nikita, role: "owner" };
const check = () => runMetricsCheck(NOW, OWNER);

const dropNotifications = () =>
  getDb().select().from(notifications).where(like(notifications.dedupeKey, "metric_drop:%"));

const priorityProposals = () =>
  getDb()
    .select()
    .from(assistantProposals)
    .where(eq(assistantProposals.actionType, "raise_priority"));

async function reset() {
  const db = getDb();
  await db.delete(productDailyStats).where(gte(productDailyStats.day, NEXT_WEEK));
  await db
    .delete(auditLog)
    .where(and(eq(auditLog.agentId, AGENT_IDS.analyst), eq(auditLog.entityId, BUG)));
  await seedDemoDataForTests(db, NOW);
}

beforeEach(reset);
afterEach(() => vi.restoreAllMocks());
afterAll(async () => {
  await reset();
  await closeDb();
});

describe("проверка метрик", () => {
  it("о падении сообщает продакт-менеджеру и предлагает действие, задачу не меняет", async () => {
    expect(await check()).toMatchObject({
      outcome: "anomaly",
      isNew: true,
      anomalies: [{ product: "payments", key: "conversion", day: "2026-12-14", value: 51 }],
    });

    const [proposal] = await priorityProposals();
    expect(proposal).toMatchObject({
      status: "pending",
      taskId: BUG,
      agentId: AGENT_IDS.analyst,
      payload: { fromImpact: 1, toImpact: 2 },
    });
    const created = await dropNotifications();
    expect(created).toMatchObject([
      {
        recipientId: MEMBER_IDS.nikita,
        type: "metric_drop",
        title: "Платежи, конверсия: 51% вместо обычных 61,8%",
        taskId: BUG,
        proposalId: proposal.id,
        isRead: false,
      },
    ]);
    expect(created[0].body).toContain("«Баг с историей переводов»");

    const [bug] = await getDb().select().from(tasks).where(eq(tasks.id, BUG));
    expect(bug.riceImpact).toBe(1);
  });

  it("повторная и одновременные проверки не создают дубликатов", async () => {
    const results = await Promise.all([check(), check(), check()]);
    const created = results.filter((result) => result.outcome === "anomaly" && result.isNew);
    expect(created).toHaveLength(1);
    expect(await check()).toMatchObject({ outcome: "anomaly", isNew: false });
    expect(await dropNotifications()).toHaveLength(1);
    expect(await priorityProposals()).toHaveLength(1);
  });

  it("после прочтения и отказа о том же падении больше не сообщает", async () => {
    await check();
    const [proposal] = await priorityProposals();
    await rejectProposal(proposal.id, OWNER);
    await markAllNotificationsRead(MEMBER_IDS.nikita);

    expect(await check()).toMatchObject({ outcome: "anomaly", isNew: false });
    expect(await dropNotifications()).toHaveLength(1);
    expect(await priorityProposals()).toHaveLength(1);
  });

  it("новое падение на следующей неделе — новое уведомление", async () => {
    await check();
    await getDb().delete(productDailyStats).where(gte(productDailyStats.day, NEXT_WEEK));
    await getDb()
      .insert(productDailyStats)
      .values(
        Array.from({ length: 8 }, (_, index) => ({
          product: "payments" as const,
          day: shiftIsoDate(NEXT_WEEK, index),
          openedCount: 100,
          submittedCount: 41,
          succeededCount: 40,
          amountRub: 40_000,
          refundedCount: 0,
        })),
      );
    expect(await runMetricsCheck(WEEK_LATER, OWNER)).toMatchObject({
      isNew: true,
      anomalies: [{ day: "2026-12-21", value: 40 }],
    });
    expect(await dropNotifications()).toHaveLength(2);
    // Предложение то же и ещё ждёт решения: второе по той же задаче не нужно.
    expect(await priorityProposals()).toHaveLength(1);
  });

  it("в пределах обычных колебаний — ничего не создаёт", async () => {
    // Конверсия 60% при обычных 61,8%, доля отказов прежняя — 4%.
    const { openedCount, day, product } = productDailyStats;
    await getDb()
      .update(productDailyStats)
      .set({
        succeededCount: sql`${openedCount} * 60 / 100`,
        submittedCount: sql`${openedCount} * 625 / 1000`,
      })
      .where(and(eq(product, "payments"), eq(day, NEXT_WEEK)));
    expect(await check()).toEqual({ outcome: "no_anomaly" });
    expect(await dropNotifications()).toHaveLength(0);
    expect(await priorityProposals()).toHaveLength(0);
  });

  it("свежих данных нет — так и говорит", async () => {
    expect(await runMetricsCheck(new Date(2027, 1, 1, 12), OWNER)).toEqual({ outcome: "no_data" });
    expect(await dropNotifications()).toHaveLength(0);
  });

  it("агент на паузе ничего не делает, после включения — сообщает", async () => {
    await setAgentStatus(AGENT_IDS.analyst, "paused", OWNER);
    expect(await check()).toEqual({ outcome: "paused" });
    expect(await dropNotifications()).toHaveLength(0);
    expect(await priorityProposals()).toHaveLength(0);

    await setAgentStatus(AGENT_IDS.analyst, "active", OWNER);
    expect(await check()).toMatchObject({ outcome: "anomaly", isNew: true });
  });

  it.each(["member", "viewer"] as const)(
    "%s: отказ, ни уведомления, ни предложения",
    async (role) => {
      expect(await runMetricsCheck(NOW, { memberId: MEMBER_IDS.alina, role })).toEqual({
        outcome: "forbidden",
      });
      expect(await dropNotifications()).toHaveLength(0);
      expect(await priorityProposals()).toHaveLength(0);
    },
  );

  it("подходящей задачи нет — уведомление без предложения", async () => {
    await getDb().update(tasks).set({ status: "in_progress" }).where(eq(tasks.id, BUG));
    await check();
    expect(await dropNotifications()).toMatchObject([{ proposalId: null, taskId: null }]);
    expect(await priorityProposals()).toHaveLength(0);
  });

  it("предложение не сохранилось — нет и уведомления, проверку можно повторить", async () => {
    vi.spyOn(proposalsRepository, "insertProposal").mockRejectedValueOnce(new Error("сбой"));
    await expect(check()).rejects.toThrow("сбой");
    expect(await dropNotifications()).toHaveLength(0);
    expect(await check()).toMatchObject({ outcome: "anomaly", isNew: true });
  });

  it("после подтверждения действие видно в истории агента", async () => {
    await check();
    const [proposal] = await priorityProposals();
    await confirmProposal(proposal.id, OWNER);
    const card = await getAgentCard(AGENT_IDS.analyst, "actions");
    expect(card?.history[0]).toMatchObject({
      actorName: "Никита",
      task: { id: BUG },
      changes: [{ label: "Impact", before: "1", after: "2" }],
    });
  });
});
