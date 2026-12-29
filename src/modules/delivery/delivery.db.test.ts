import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, it } from "vitest";

import { toLocalIsoDate } from "@/lib/date";
import { closeDb, getDb } from "@/lib/db/client";
import { loadLocalEnv } from "@/lib/db/load-env";
import { getDeliveryMetrics } from "@/modules/delivery/service";
import { tasks } from "@/modules/tasks/schema";
import { demoTaskId } from "@/seed/demo-data";
import { seedDemoDataForTests } from "@/seed/test-seed";

// Работает с настоящей базой: pnpm test:db. Перезаписывает демо-данные, как pnpm db:seed.

loadLocalEnv();

const NOW = new Date();
const metrics = () => getDeliveryMetrics(toLocalIsoDate(NOW));

beforeAll(() => seedDemoDataForTests(getDb(), NOW));
afterAll(async () => {
  await seedDemoDataForTests(getDb(), NOW);
  await closeDb();
});

it("читает смены статусов из журнала: шесть недель, медиана и прогноз", async () => {
  const { weeks, cycleTime, forecast } = await metrics();
  expect(weeks).toHaveLength(6);
  // Последнюю неделю не сверяем: «Обновить подсказки» закрыта 46 часов назад и бывает в ней.
  expect(weeks.slice(0, 5).map(({ hours }) => hours)).toEqual([22, 30, 18, 28, 34]);
  expect(cycleTime?.count).toBeGreaterThanOrEqual(12);
  expect(forecast.kind).toBe("range");
});

it("удалённая задача в метрики не входит", async () => {
  await getDb()
    .update(tasks)
    .set({ deletedAt: new Date() })
    .where(eq(tasks.id, demoTaskId(101)));
  expect((await metrics()).weeks[0]).toMatchObject({ tasks: 1, hours: 8 });
});
