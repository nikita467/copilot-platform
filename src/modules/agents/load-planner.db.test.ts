import { and, eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { closeDb, getDb } from "@/lib/db/client";
import { loadLocalEnv } from "@/lib/db/load-env";
import { runWorkloadCheck } from "@/modules/agents/load-planner";
import { setAgentStatus } from "@/modules/agents/service";
import type { Actor } from "@/modules/auth/permissions";
import { auditLog } from "@/modules/audit/schema";
import { assistantProposals } from "@/modules/proposals/schema";
import {
  confirmProposal,
  getPendingReassignments,
  rejectProposal,
} from "@/modules/proposals/service";
import { tasks } from "@/modules/tasks/schema";
import { getTeamLoad } from "@/modules/team/service";
import { AGENT_IDS } from "@/seed/demo-agents";
import { demoTaskId, MEMBER_IDS } from "@/seed/demo-data";
import { DEMO_PROPOSALS } from "@/seed/demo-proposals";
import { seedDemoDataForTests } from "@/seed/test-seed";

// Работает с настоящей базой: pnpm test:db. Перезаписывает демо-данные, как pnpm db:seed.

loadLocalEnv();

const NOW = new Date(2026, 11, 15, 12);
const SEEDED = DEMO_PROPOSALS[0].id;
const DARK_THEME = demoTaskId(5);
const BUG = demoTaskId(6);

const OWNER: Actor = { memberId: MEMBER_IDS.nikita, role: "owner" };
const check = () => runWorkloadCheck(OWNER);
const reject = (id: string) => rejectProposal(id, OWNER);

const setTask = (id: string, patch: Partial<typeof tasks.$inferInsert>) =>
  getDb().update(tasks).set(patch).where(eq(tasks.id, id));

const assigneeOf = async (id: string) =>
  (await getDb().select().from(tasks).where(eq(tasks.id, id)))[0].assigneeId;

const percentOf = async (id: string) =>
  (await getTeamLoad()).find((member) => member.id === id)?.percent;

/** Подтверждение пишет событие о демо-задаче. Убираем его, иначе оно помешает тесту seed. */
async function reset() {
  await getDb()
    .delete(auditLog)
    .where(and(eq(auditLog.agentId, AGENT_IDS.planner), eq(auditLog.entityId, DARK_THEME)));
  await seedDemoDataForTests(getDb(), NOW);
}

beforeEach(reset);
afterAll(async () => {
  await reset();
  await closeDb();
});

describe("проверка нагрузки", () => {
  it("предлагает снять задачу с перегруженного, саму задачу не меняет", async () => {
    await reject(SEEDED);
    expect(await check()).toEqual({ outcome: "created", count: 1 });

    const [pending] = await getPendingReassignments();
    expect(pending).toMatchObject({
      fromMemberId: MEMBER_IDS.artem,
      proposal: { status: "pending", task: { id: DARK_THEME } },
    });
    const [row] = await getDb()
      .select()
      .from(assistantProposals)
      .where(eq(assistantProposals.id, pending.proposal.id));
    expect(row.agentId).toBe(AGENT_IDS.planner);
    expect(await assigneeOf(DARK_THEME)).toBe(MEMBER_IDS.artem);
  });

  it("повторная и одновременные проверки не создают дубликатов", async () => {
    await reject(SEEDED);
    const results = await Promise.all([check(), check(), check()]);
    expect(results.map(({ outcome }) => outcome).sort()).toEqual([
      "already_pending",
      "already_pending",
      "created",
    ]);
    expect(await check()).toEqual({ outcome: "already_pending" });
    expect(await getPendingReassignments()).toHaveLength(1);
  });

  it("пока старое не решено, нового нет даже по другой задаче", async () => {
    // «Тёмную тему» начали: теперь подходит только баг, но прежнее предложение ещё ждёт.
    await setTask(DARK_THEME, { status: "in_progress" });
    expect(await check()).toEqual({ outcome: "already_pending" });
    expect((await getPendingReassignments()).map(({ proposal }) => proposal.id)).toEqual([SEEDED]);

    await reject(SEEDED);
    expect(await check()).toEqual({ outcome: "created", count: 1 });
    expect(await getPendingReassignments()).toMatchObject([{ proposal: { task: { id: BUG } } }]);
  });

  it("после подтверждения задача передана, перегруза больше нет", async () => {
    await confirmProposal(SEEDED, OWNER);
    expect(await assigneeOf(DARK_THEME)).toBe(MEMBER_IDS.nikita);
    expect(await percentOf(MEMBER_IDS.artem)).toBe(87);
    expect(await percentOf(MEMBER_IDS.nikita)).toBe(80);
    expect(await check()).toEqual({ outcome: "no_overload" });
    expect(await getPendingReassignments()).toEqual([]);
  });

  it("агент на паузе ничего не предлагает, после включения — предлагает", async () => {
    await reject(SEEDED);
    await setAgentStatus(AGENT_IDS.planner, "paused", OWNER);
    expect(await check()).toEqual({ outcome: "paused" });
    expect(await getPendingReassignments()).toEqual([]);

    await setAgentStatus(AGENT_IDS.planner, "active", OWNER);
    expect(await check()).toEqual({ outcome: "created", count: 1 });
  });

  it.each(["member", "viewer"] as const)("%s: отказ, предложений нет", async (role) => {
    await reject(SEEDED);
    expect(await runWorkloadCheck({ memberId: MEMBER_IDS.alina, role })).toEqual({
      outcome: "forbidden",
    });
    expect(await getPendingReassignments()).toEqual([]);
  });

  it("передать нечего — предложения нет", async () => {
    await reject(SEEDED);
    await getDb()
      .update(tasks)
      .set({ status: "in_progress" })
      .where(and(eq(tasks.assigneeId, MEMBER_IDS.artem), eq(tasks.status, "todo")));
    expect(await check()).toEqual({ outcome: "no_option" });
    expect(await getPendingReassignments()).toEqual([]);
  });
});
