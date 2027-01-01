import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, it } from "vitest";

import { closeDb, getDb } from "@/lib/db/client";
import { loadLocalEnv } from "@/lib/db/load-env";
import type { Actor } from "@/modules/auth/permissions";
import { knowledgeEntries } from "@/modules/knowledge/schema";
import { rooms } from "@/modules/rooms/schema";
import { tasks } from "@/modules/tasks/schema";
import { getTourTargets, TOUR_ENTRY_ID, TOUR_ROOM_ID, TOUR_TASK_ID } from "@/modules/tour/service";
import { MEMBER_IDS } from "@/seed/demo-data";
import { seedDemoDataForTests } from "@/seed/test-seed";

// Работает с настоящей базой: pnpm test:db. Перезаписывает демо-данные, как pnpm db:seed.

loadLocalEnv();

const NIKITA: Actor = { memberId: MEMBER_IDS.nikita, role: "owner" };

async function setDeletedAt(deletedAt: Date | null) {
  await getDb().update(tasks).set({ deletedAt }).where(eq(tasks.id, TOUR_TASK_ID));
  await getDb().update(rooms).set({ deletedAt }).where(eq(rooms.id, TOUR_ROOM_ID));
  await getDb()
    .update(knowledgeEntries)
    .set({ deletedAt })
    .where(eq(knowledgeEntries.id, TOUR_ENTRY_ID));
}

beforeAll(async () => {
  await seedDemoDataForTests(getDb(), new Date());
});

afterAll(async () => {
  await setDeletedAt(null);
  await closeDb();
});

it("находит демо-задачу, комнату и разбор, а удалённые не показывает", async () => {
  expect(await getTourTargets(NIKITA)).toEqual({
    taskId: TOUR_TASK_ID,
    roomId: TOUR_ROOM_ID,
    entryId: TOUR_ENTRY_ID,
  });

  await setDeletedAt(new Date());
  expect(await getTourTargets(NIKITA)).toEqual({ taskId: null, roomId: null, entryId: null });
});

it.each(["member", "viewer"] as const)("роли %s отказывает", async (role) => {
  expect(await getTourTargets({ ...NIKITA, role })).toBe("forbidden");
});
