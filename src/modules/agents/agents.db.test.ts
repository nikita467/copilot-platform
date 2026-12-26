import { randomUUID } from "node:crypto";

import { and, eq, inArray, or } from "drizzle-orm";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { closeDb, getDb } from "@/lib/db/client";
import { loadLocalEnv } from "@/lib/db/load-env";
import type { AgentHistoryItem } from "@/modules/agents/agent-history";
import { agents } from "@/modules/agents/schema";
import { getAgentCard, getAgents, setAgentStatus } from "@/modules/agents/service";
import type { AgentHistoryFilter } from "@/modules/agents/types";
import type { AssistantSuggestion } from "@/modules/assistant/types";
import type { Actor } from "@/modules/auth/permissions";
import * as auditRepository from "@/modules/audit/repository";
import { auditLog } from "@/modules/audit/schema";
import { assistantProposals } from "@/modules/proposals/schema";
import { confirmProposal, saveSuggestions } from "@/modules/proposals/service";
import { tasks } from "@/modules/tasks/schema";
import { AGENT_IDS } from "@/seed/demo-agents";
import { demoTaskId, MEMBER_IDS } from "@/seed/demo-data";
import { DEMO_PROPOSALS } from "@/seed/demo-proposals";
import { seedDemoDataForTests } from "@/seed/test-seed";

// Работает с настоящей базой: pnpm test:db. Перезаписывает демо-данные, как pnpm db:seed.

loadLocalEnv();

const NOW = new Date("2026-12-15T12:00:00Z");
const HOUR_MS = 60 * 60 * 1000;
const { planner, analyst } = AGENT_IDS;

const OWNER: Actor = { memberId: MEMBER_IDS.nikita, role: "owner" };

const addedIds: string[] = [];

/** Убирает записи, которые тест добавил агентам: seed чужие события не трогает. */
async function reset() {
  const db = getDb();
  await db
    .delete(auditLog)
    .where(or(inArray(auditLog.agentId, [planner, analyst]), inArray(auditLog.id, addedIds)));
  await seedDemoDataForTests(db, NOW);
}

beforeEach(reset);
afterEach(() => vi.restoreAllMocks());
afterAll(async () => {
  await reset();
  await closeDb();
});

const statusEvents = () =>
  getDb()
    .select()
    .from(auditLog)
    .where(and(eq(auditLog.entityType, "agent"), eq(auditLog.entityId, planner)));

async function statusOf(id: string) {
  const [row] = await getDb().select().from(agents).where(eq(agents.id, id));
  return row.status;
}

async function history(filter: AgentHistoryFilter, id = planner): Promise<AgentHistoryItem[]> {
  const card = await getAgentCard(id, filter);
  return card?.history ?? [];
}

async function addAction(agentId: string | null, hoursAgo: number) {
  const id = randomUUID();
  addedIds.push(id);
  await getDb()
    .insert(auditLog)
    .values({
      id,
      actorType: "assistant",
      actorMemberId: MEMBER_IDS.nikita,
      agentId,
      action: "updated",
      entityType: "task",
      entityId: demoTaskId(5),
      before: { estimateHours: 1 },
      after: { estimateHours: 2 },
      createdAt: new Date(NOW.getTime() - hoursAgo * HOUR_MS),
    });
}

describe("пауза", () => {
  it("меняет статус и пишет событие с человеком; включение — ещё одно", async () => {
    expect(await setAgentStatus(planner, "paused", OWNER)).toEqual({ success: true });
    expect(await statusOf(planner)).toBe("paused");
    expect(await statusEvents()).toMatchObject([
      {
        actorType: "human",
        actorMemberId: MEMBER_IDS.nikita,
        agentId: null,
        action: "updated",
        before: { status: "active" },
        after: { status: "paused" },
      },
    ]);

    await setAgentStatus(planner, "active", OWNER);
    expect(await statusOf(planner)).toBe("active");
    expect(await statusEvents()).toHaveLength(2);
  });

  it("повторное и одновременное нажатие не пишут лишних событий", async () => {
    const pause = () => setAgentStatus(planner, "paused", OWNER);
    expect(await Promise.all([pause(), pause()])).toEqual([{ success: true }, { success: true }]);
    await pause();
    expect(await statusEvents()).toHaveLength(1);
  });

  it("журнал не записался — статус прежний", async () => {
    vi.spyOn(auditRepository, "insertAuditEvent").mockRejectedValueOnce(new Error("журнал сломан"));
    await expect(setAgentStatus(planner, "paused", OWNER)).rejects.toThrow("журнал");
    expect(await statusOf(planner)).toBe("active");
  });

  it.each(["member", "viewer"] as const)("%s: отказ, статус и журнал прежние", async (role) => {
    const actor: Actor = { memberId: MEMBER_IDS.alina, role };
    expect(await setAgentStatus(planner, "paused", actor)).toEqual({
      success: false,
      forbidden: true,
    });
    expect(await statusOf(planner)).toBe("active");
    expect(await statusEvents()).toHaveLength(0);
  });

  it("агента нет — понятный ответ", async () => {
    const missing = { success: false, notFound: true };
    expect(await setAgentStatus(randomUUID(), "paused", OWNER)).toEqual(missing);
    expect(await getAgentCard(randomUUID(), "all")).toBeNull();
  });
});

describe("пауза и предложения", () => {
  // Отдельная задача: по «Тёмной теме» уже ждёт решения демо-предложение.
  const suggestion: AssistantSuggestion = {
    kind: "reassign_task",
    title: "Переназначить",
    reason: "Перегруз",
    task: { id: demoTaskId(6), title: "Баг с историей переводов" },
    fromMemberId: MEMBER_IDS.artem,
    toMemberId: MEMBER_IDS.nikita,
  };

  it("на паузе новых предложений нет, после включения — есть", async () => {
    const count = async () => (await getDb().select().from(assistantProposals)).length;
    const before = await count();
    await setAgentStatus(planner, "paused", OWNER);
    expect(await saveSuggestions([suggestion], OWNER)).toEqual({
      proposals: [],
      pausedAgents: ["Планировщик нагрузки"],
    });
    expect(await count()).toBe(before);

    await setAgentStatus(planner, "active", OWNER);
    const saved = await saveSuggestions([suggestion], OWNER);
    expect(saved).toMatchObject({ proposals: [{ status: "pending" }], pausedAgents: [] });
  });

  it("старую карточку решить можно и на паузе; действие попадает в историю агента", async () => {
    await setAgentStatus(planner, "paused", OWNER);
    const maria: Actor = { memberId: MEMBER_IDS.maria, role: "member" };
    const result = await confirmProposal(DEMO_PROPOSALS[0].id, maria);
    expect(result).toMatchObject({ status: "confirmed" });

    const [event] = await getDb()
      .select()
      .from(auditLog)
      .where(and(eq(auditLog.agentId, planner), eq(auditLog.actorMemberId, MEMBER_IDS.maria)));
    expect(event).toMatchObject({ actorType: "assistant", entityId: demoTaskId(5) });

    expect((await history("actions")).find((item) => item.id === event.id)).toMatchObject({
      actorName: "Мария",
      task: { id: demoTaskId(5), title: "Тёмная тема" },
      changes: [{ label: "Исполнитель", before: "Артём", after: "Никита" }],
    });
  });
});

describe("фильтр истории", () => {
  it("каждый вид отдаёт только своё, новые сверху", async () => {
    await setAgentStatus(planner, "paused", OWNER);
    await setAgentStatus(planner, "active", { memberId: MEMBER_IDS.alina, role: "owner" });
    // Чужое: другой агент, ассистент без агента и пауза другого агента.
    await addAction(analyst, 1);
    await addAction(null, 1);
    await setAgentStatus(analyst, "paused", OWNER);

    const actions = await history("actions");
    expect(actions).toMatchObject([{ kind: "action", task: { title: "Тёмная тема" } }]);

    const status = await history("status");
    expect(status).toMatchObject([
      { kind: "status", status: "active", actorName: "Алина" },
      { kind: "status", status: "paused", actorName: "Никита" },
    ]);

    const all = await history("all");
    expect(new Set(all.map((item) => item.id))).toEqual(
      new Set([...status, ...actions].map((item) => item.id)),
    );
    const times = all.map((item) => item.createdAt);
    expect(times).toEqual([...times].sort().reverse());
  });

  it("задачу удалили — действие остаётся, но без ссылки", async () => {
    await getDb()
      .update(tasks)
      .set({ deletedAt: new Date() })
      .where(eq(tasks.id, demoTaskId(5)));
    expect(await history("actions")).toMatchObject([{ kind: "action", task: null }]);
  });
});

describe("последняя активность", () => {
  const find = async (id: string) => (await getAgents(NOW)).find((agent) => agent.id === id);

  it("считает действия агента; граница суток включительно; пауза не считается", async () => {
    await addAction(analyst, 25);
    await addAction(analyst, 24);
    await addAction(analyst, 2);
    await setAgentStatus(analyst, "paused", OWNER);
    expect(await find(analyst)).toMatchObject({
      status: "paused",
      lastActionAt: new Date(NOW.getTime() - 2 * HOUR_MS),
      actionsLastDay: 2,
    });
  });

  it("агент без действий", async () => {
    await getDb().delete(auditLog).where(eq(auditLog.agentId, analyst));
    expect(await find(analyst)).toMatchObject({ lastActionAt: null, actionsLastDay: 0 });
  });

  it("агенты по алфавиту", async () => {
    const names = (await getAgents(NOW)).map((agent) => agent.name);
    expect(names).toEqual(["Аналитик метрик", "Планировщик нагрузки", "Составитель отчётов"]);
  });
});

it("база не даёт приписать агенту действие человека", async () => {
  await expect(
    auditRepository.insertAuditEvent(getDb(), {
      actorType: "human",
      actorMemberId: MEMBER_IDS.nikita,
      agentId: planner,
      action: "updated",
      entityType: "task",
      entityId: demoTaskId(5),
      before: { estimateHours: 1 },
      after: { estimateHours: 2 },
    }),
  ).rejects.toThrow();
});
