import { randomUUID } from "node:crypto";

import { and, eq, inArray } from "drizzle-orm";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { closeDb, getDb } from "@/lib/db/client";
import { loadLocalEnv } from "@/lib/db/load-env";
import * as auditRepository from "@/modules/audit/repository";
import { auditLog } from "@/modules/audit/schema";
import type { Actor } from "@/modules/auth/permissions";
import { getTeamSettings, updateMember } from "@/modules/team/members-service";
import { teamMembers } from "@/modules/team/schema";
import { users } from "@/modules/users/schema";
import { MEMBER_IDS } from "@/seed/demo-data";
import { USER_IDS } from "@/seed/demo-users";
import { seedDemoDataForTests } from "@/seed/test-seed";

// Работает с настоящей базой: pnpm test:db. Перезаписывает демо-данные, как pnpm db:seed.

loadLocalEnv();

const NIKITA: Actor = { memberId: MEMBER_IDS.nikita, role: "owner" };
const ALINA_OWNER: Actor = { memberId: MEMBER_IDS.alina, role: "owner" };
const denied = (reason: string) => ({ success: false, reason });

const ownEvents = and(
  inArray(auditLog.entityType, ["team_member", "user"]),
  inArray(auditLog.entityId, [...Object.values(MEMBER_IDS), ...Object.values(USER_IDS)]),
);

async function reset() {
  await getDb().delete(auditLog).where(ownEvents);
  await seedDemoDataForTests(getDb(), new Date());
}

beforeEach(reset);
afterEach(() => vi.restoreAllMocks());
afterAll(async () => {
  await reset();
  await closeDb();
});

const events = () => getDb().select().from(auditLog).where(ownEvents);

async function stateOf(name: keyof typeof MEMBER_IDS) {
  const members = await getTeamSettings(NIKITA);
  const member = members.find(({ id }) => id === MEMBER_IDS[name]);
  return { appRole: member?.appRole, hours: member?.weeklyCapacityHours };
}

describe("изменение участника", () => {
  it("роль и часы меняются вместе, на каждую запись — своё событие", async () => {
    const before = (await stateOf("artem")).hours;
    const update = { appRole: "viewer", weeklyCapacityHours: 20 } as const;
    expect(await updateMember(MEMBER_IDS.artem, update, NIKITA)).toEqual({
      success: true,
      changed: true,
    });
    expect(await stateOf("artem")).toEqual({ appRole: "viewer", hours: 20 });

    const saved = await events();
    expect(saved).toHaveLength(2);
    expect(saved.find(({ entityType }) => entityType === "user")).toMatchObject({
      actorMemberId: MEMBER_IDS.nikita,
      entityId: USER_IDS.artem,
      before: { appRole: "member" },
      after: { appRole: "viewer" },
    });
    expect(saved.find(({ entityType }) => entityType === "team_member")).toMatchObject({
      actorMemberId: MEMBER_IDS.nikita,
      entityId: MEMBER_IDS.artem,
      before: { weeklyCapacityHours: before },
      after: { weeklyCapacityHours: 20 },
    });
  });

  it("то же самое или пусто — успех без событий", async () => {
    const same = { success: true, changed: false };
    expect(await updateMember(MEMBER_IDS.artem, { appRole: "member" }, NIKITA)).toEqual(same);
    expect(await updateMember(MEMBER_IDS.artem, {}, NIKITA)).toEqual(same);
    expect(await events()).toEqual([]);
  });

  it.each(["member", "viewer"] as const)("%s: отказ, ничего не меняется", async (role) => {
    const actor: Actor = { memberId: MEMBER_IDS.alina, role };
    const before = await stateOf("artem");
    const update = { appRole: "owner", weeklyCapacityHours: 1 } as const;
    expect(await updateMember(MEMBER_IDS.artem, update, actor)).toEqual(denied("forbidden"));
    // И себе прав не добавить.
    expect(await updateMember(MEMBER_IDS.alina, { appRole: "owner" }, actor)).toEqual(
      denied("forbidden"),
    );
    expect(await stateOf("artem")).toEqual(before);
    expect(await events()).toEqual([]);
  });

  it("свою роль сменить нельзя, свои часы — можно", async () => {
    const id = MEMBER_IDS.nikita;
    expect(await updateMember(id, { appRole: "viewer", weeklyCapacityHours: 5 }, NIKITA)).toEqual(
      denied("ownRole"),
    );
    expect(await events()).toEqual([]);
    await updateMember(id, { weeklyCapacityHours: 5 }, NIKITA);
    expect(await stateOf("nikita")).toEqual({ appRole: "owner", hours: 5 });
  });

  it("два владельца снимают роль друг с друга — один владелец остаётся", async () => {
    await updateMember(MEMBER_IDS.alina, { appRole: "owner" }, NIKITA);
    const results = await Promise.all([
      updateMember(MEMBER_IDS.alina, { appRole: "member" }, NIKITA),
      updateMember(MEMBER_IDS.nikita, { appRole: "member" }, ALINA_OWNER),
    ]);
    expect(results).toContainEqual({ success: true, changed: true });
    expect(results).toContainEqual(denied("forbidden"));
    const owners = await getDb().select().from(users).where(eq(users.appRole, "owner"));
    expect(owners).toHaveLength(1);
  });

  it("участника нет или у него нет входа — понятный ответ", async () => {
    expect(await updateMember(randomUUID(), { weeklyCapacityHours: 5 }, NIKITA)).toEqual(
      denied("notFound"),
    );
    await getDb()
      .update(teamMembers)
      .set({ userId: null })
      .where(eq(teamMembers.id, MEMBER_IDS.artem));
    expect(await stateOf("artem")).toMatchObject({ appRole: null });
    expect(await updateMember(MEMBER_IDS.artem, { appRole: "owner" }, NIKITA)).toEqual(
      denied("noLogin"),
    );
  });

  it("журнал не записался — не меняется ни роль, ни часы", async () => {
    const before = await stateOf("artem");
    const insert = auditRepository.insertAuditEvent;
    // Первое событие проходит, падает второе: откатиться должно всё.
    vi.spyOn(auditRepository, "insertAuditEvent")
      .mockImplementationOnce(insert)
      .mockRejectedValueOnce(new Error("журнал сломан"));
    const update = { appRole: "viewer", weeklyCapacityHours: 7 } as const;
    await expect(updateMember(MEMBER_IDS.artem, update, NIKITA)).rejects.toThrow("журнал");
    expect(await stateOf("artem")).toEqual(before);
    expect(await events()).toEqual([]);
  });
});

describe("что видно", () => {
  it("роли в приложении приходят только тому, кто ими управляет", async () => {
    const forOwner = await getTeamSettings(NIKITA);
    expect(forOwner.map(({ appRole }) => appRole)).not.toContain(null);
    expect(forOwner.filter(({ isSelf }) => isSelf)).toMatchObject([{ fullName: "Никита" }]);

    const forViewer = await getTeamSettings({ memberId: MEMBER_IDS.denis, role: "viewer" });
    expect(forViewer).toHaveLength(forOwner.length);
    expect(forViewer.every(({ appRole }) => appRole === null)).toBe(true);
  });
});
