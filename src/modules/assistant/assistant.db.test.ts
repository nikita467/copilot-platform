import { asc } from "drizzle-orm";
import { afterAll, beforeAll, expect, it } from "vitest";

import { toLocalIsoDate } from "@/lib/date";
import { closeDb, getDb } from "@/lib/db/client";
import { loadLocalEnv } from "@/lib/db/load-env";
import { formatNumber } from "@/lib/format";
import { getAssistant } from "@/modules/assistant/service";
import { ASSISTANT_SCENARIOS } from "@/modules/assistant/types";
import { auditLog } from "@/modules/audit/schema";
import { productDailyStats, productMonthlyAudience } from "@/modules/metrics/schema";
import { getMetricChecks } from "@/modules/metrics/service";
import { notifications } from "@/modules/notifications/schema";
import { assistantProposals } from "@/modules/proposals/schema";
import { tasks } from "@/modules/tasks/schema";
import { teamMembers } from "@/modules/team/schema";
import { users } from "@/modules/users/schema";
import { demoTaskId, MEMBER_IDS } from "@/seed/demo-data";
import { DEMO_PROPOSALS } from "@/seed/demo-proposals";
import { seedDemoDataForTests } from "@/seed/test-seed";

// Работает с настоящей базой: pnpm test:db. Перезаписывает демо-данные, как pnpm db:seed.

loadLocalEnv();

const context = { now: new Date(), memberId: MEMBER_IDS.nikita };

/** Полное содержимое всех таблиц. */
async function snapshot() {
  const db = getDb();
  return {
    auditLog: await db.select().from(auditLog).orderBy(asc(auditLog.id)),
    metricDays: await db.select().from(productDailyStats).orderBy(asc(productDailyStats.id)),
    metricAudience: await db
      .select()
      .from(productMonthlyAudience)
      .orderBy(asc(productMonthlyAudience.id)),
    notifications: await db.select().from(notifications).orderBy(asc(notifications.id)),
    proposals: await db.select().from(assistantProposals).orderBy(asc(assistantProposals.id)),
    tasks: await db.select().from(tasks).orderBy(asc(tasks.id)),
    teamMembers: await db.select().from(teamMembers).orderBy(asc(teamMembers.id)),
    users: await db.select().from(users).orderBy(asc(users.id)),
  };
}

beforeAll(async () => {
  await seedDemoDataForTests(getDb(), context.now);
});
afterAll(closeDb);

it("все сценарии отвечают, а база до и после одинаковая", async () => {
  const before = await snapshot();
  expect(before.tasks.length).toBeGreaterThan(0);

  for (const scenario of ASSISTANT_SCENARIOS) {
    const answer = await getAssistant().answer(scenario, context);
    expect(answer.summary, scenario).not.toBe("");
  }

  expect(await snapshot()).toEqual(before);
});

it("ответы считаются по данным из базы", async () => {
  const overdue = await getAssistant().answer("overdue", context);
  expect(overdue.sections[0].items.map((item) => item.task?.id)).toContain(demoTaskId(6));

  const conversion = await getAssistant().answer("conversion_drop", context);
  // Конверсия дня зависит от дня недели, поэтому число берём из метрик, а не пишем здесь.
  const checks = await getMetricChecks(toLocalIsoDate(context.now));
  const drop = checks.find(({ product, key }) => product === "payments" && key === "conversion");
  expect(drop).toMatchObject({ isAnomaly: true, usual: expect.any(Number) });
  expect(conversion.summary).toContain(
    `${formatNumber(drop!.value)}% вместо обычных ${formatNumber(drop!.usual)}%`,
  );
  expect(conversion.suggestions[0]).toMatchObject({ task: { id: demoTaskId(6) }, toImpact: 2 });

  const overload = await getAssistant().answer("overload", context);
  expect(overload.suggestions[0]).toMatchObject({
    task: { id: demoTaskId(5) },
    toMemberId: MEMBER_IDS.nikita,
  });
  // Демо-карточка из уведомления — то же самое, что ассистент предложит сам.
  const [{ title, reason, payload }] = DEMO_PROPOSALS;
  expect(overload.suggestions[0]).toMatchObject({ title, reason, ...payload });
});
