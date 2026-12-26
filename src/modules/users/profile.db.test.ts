import { and, eq, inArray } from "drizzle-orm";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { closeDb, getDb } from "@/lib/db/client";
import { loadLocalEnv } from "@/lib/db/load-env";
import * as auditRepository from "@/modules/audit/repository";
import { auditLog } from "@/modules/audit/schema";
import { getActiveUser } from "@/modules/auth/service";
import type { Actor } from "@/modules/auth/permissions";
import { teamMembers } from "@/modules/team/schema";
import { users } from "@/modules/users/schema";
import { renameSelf, setOwnTheme } from "@/modules/users/service";
import { MEMBER_IDS } from "@/seed/demo-data";
import { USER_IDS } from "@/seed/demo-users";
import { seedDemoDataForTests } from "@/seed/test-seed";

// Работает с настоящей базой: pnpm test:db. Перезаписывает демо-данные, как pnpm db:seed.

loadLocalEnv();

const ALINA: Actor = { memberId: MEMBER_IDS.alina, role: "member" };
const DENIS: Actor = { memberId: MEMBER_IDS.denis, role: "viewer" };
const TOUCHED = [...Object.values(MEMBER_IDS), ...Object.values(USER_IDS)];

const ownEvents = and(
  inArray(auditLog.entityType, ["team_member", "user"]),
  inArray(auditLog.entityId, TOUCHED),
);

/** Имена возвращает seed, а тему он не трогает: её и свои события убираем сами. */
async function reset() {
  await getDb().delete(auditLog).where(ownEvents);
  await getDb().update(users).set({ theme: null });
  await seedDemoDataForTests(getDb(), new Date());
}

beforeEach(reset);
afterEach(() => vi.restoreAllMocks());
afterAll(async () => {
  await reset();
  await closeDb();
});

const events = () => getDb().select().from(auditLog).where(ownEvents);

async function namesOf(memberId: string) {
  const [row] = await getDb()
    .select({ member: teamMembers.fullName, user: users.name })
    .from(teamMembers)
    .innerJoin(users, eq(teamMembers.userId, users.id))
    .where(eq(teamMembers.id, memberId));
  return row;
}

describe("своё имя", () => {
  it.each([ALINA, DENIS])("$role меняет своё имя, в журнале — одно событие", async (actor) => {
    const before = (await namesOf(actor.memberId)).member;
    expect(await renameSelf("Саша Лебедь", actor)).toEqual({ success: true, changed: true });
    expect(await namesOf(actor.memberId)).toEqual({ member: "Саша Лебедь", user: "Саша Лебедь" });
    expect(await events()).toMatchObject([
      {
        actorType: "human",
        actorMemberId: actor.memberId,
        action: "updated",
        entityType: "team_member",
        entityId: actor.memberId,
        before: { fullName: before },
        after: { fullName: "Саша Лебедь" },
      },
    ]);
  });

  it("прежнее имя — успех без события", async () => {
    expect(await renameSelf("Алина", ALINA)).toEqual({ success: true, changed: false });
    expect(await events()).toEqual([]);
  });

  it("чужое имя занять нельзя, даже другими буквами; сменить регистр своего — можно", async () => {
    expect(await renameSelf("аРтём", ALINA)).toEqual({ success: false, reason: "taken" });
    expect(await namesOf(MEMBER_IDS.alina)).toEqual({ member: "Алина", user: "Алина" });
    expect(await events()).toEqual([]);
    expect(await renameSelf("АЛИНА", ALINA)).toEqual({ success: true, changed: true });
  });

  it("двое одновременно берут одно имя — достаётся одному", async () => {
    const results = await Promise.all([renameSelf("Саша", ALINA), renameSelf("Саша", DENIS)]);
    expect(results.map(({ success }) => success).sort()).toEqual([false, true]);
    expect(await events()).toHaveLength(1);
  });

  it("журнал не записался — имя прежнее", async () => {
    vi.spyOn(auditRepository, "insertAuditEvent").mockRejectedValueOnce(new Error("журнал сломан"));
    await expect(renameSelf("Саша", ALINA)).rejects.toThrow("журнал");
    expect(await namesOf(MEMBER_IDS.alina)).toEqual({ member: "Алина", user: "Алина" });
  });

  it("человека убрали из команды — ничего не меняется", async () => {
    await getDb()
      .update(teamMembers)
      .set({ deletedAt: new Date() })
      .where(eq(teamMembers.id, MEMBER_IDS.alina));
    const gone = { success: false, reason: "notFound" };
    expect(await renameSelf("Саша", ALINA)).toEqual(gone);
    expect(await setOwnTheme("light", ALINA)).toEqual(gone);
    expect(await events()).toEqual([]);
  });
});

describe("своя тема", () => {
  it("сохраняется только у себя; повтор и одновременные нажатия не пишут лишнего", async () => {
    const light = () => setOwnTheme("light", DENIS);
    expect(await Promise.all([light(), light()])).toEqual([{ success: true }, { success: true }]);
    expect((await getActiveUser(USER_IDS.denis))?.theme).toBe("light");
    expect((await getActiveUser(USER_IDS.alina))?.theme).toBeNull();
    expect(await events()).toMatchObject([
      {
        actorMemberId: MEMBER_IDS.denis,
        entityType: "user",
        entityId: USER_IDS.denis,
        before: { theme: null },
        after: { theme: "light" },
      },
    ]);
  });

  it("pnpm db:seed выбранную тему не сбрасывает", async () => {
    await setOwnTheme("light", DENIS);
    await seedDemoDataForTests(getDb(), new Date());
    expect((await getActiveUser(USER_IDS.denis))?.theme).toBe("light");
  });
});
