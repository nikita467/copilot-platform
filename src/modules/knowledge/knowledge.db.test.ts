import { randomUUID } from "node:crypto";

import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { toLocalIsoDate } from "@/lib/date";
import { closeDb, getDb } from "@/lib/db/client";
import { loadLocalEnv } from "@/lib/db/load-env";
import type { Actor } from "@/modules/auth/permissions";
import * as auditRepository from "@/modules/audit/repository";
import { auditLog } from "@/modules/audit/schema";
import type { EntryInput } from "@/modules/knowledge/entry-form-schema";
import { getKnowledgeGraph } from "@/modules/knowledge/graph-service";
import type { LinkInput } from "@/modules/knowledge/link-form-schema";
import { knowledgeEntries, knowledgeLinks } from "@/modules/knowledge/schema";
import {
  addKnowledgeLink,
  createKnowledgeEntry,
  getKnowledgeEntries,
  getKnowledgeEntryCard,
  getLinkTargets,
  removeKnowledgeLink,
  updateKnowledgeEntry,
} from "@/modules/knowledge/service";
import type {
  KnowledgeEntryType,
  KnowledgeLinkType,
  LinkTargetKind,
} from "@/modules/knowledge/types";
import { tasks } from "@/modules/tasks/schema";
import { AGENT_IDS } from "@/seed/demo-agents";
import { demoTaskId, MEMBER_IDS } from "@/seed/demo-data";
import { KNOWLEDGE_IDS as IDS } from "@/seed/demo-knowledge";
import { seedDemoDataForTests } from "@/seed/test-seed";

// Работает с настоящей базой: pnpm test:db. Перезаписывает демо-данные, как pnpm db:seed.

// Журнал настоящий, но его можно один раз «сломать», чтобы проверить откат.
vi.mock("@/modules/audit/repository", async (importOriginal) => {
  const actual = await importOriginal<typeof auditRepository>();
  return { ...actual, insertAuditEvent: vi.fn(actual.insertAuditEvent) };
});

loadLocalEnv();

const ME = MEMBER_IDS.nikita;
const AS_ME: Actor = { memberId: ME, role: "owner" };
const INPUT = { title: "Решение: новый возврат", type: "decision", body: "Текст" } as const;
const CASE = {
  title: "Разбор: возвраты",
  type: "case",
  problem: "Возвраты шли неделю",
  actions: null,
  result: null,
} as const;
const KNOWLEDGE_EVENTS = inArray(auditLog.entityType, ["knowledge_entry", "knowledge_link"]);

const link = (type: KnowledgeLinkType, id: string, kind: LinkTargetKind = "entry"): LinkInput => ({
  type,
  target: { kind, id },
});

/** Новая запись; отказ здесь — ошибка теста. */
async function createEntry(input: EntryInput, actor: Actor): Promise<string> {
  const result = await createKnowledgeEntry(input, actor);
  if (result.status !== "created") throw new Error(`запись не создана: ${result.status}`);
  return result.id;
}

const snapshot = async () => [
  await getDb().select().from(knowledgeEntries).orderBy(knowledgeEntries.id),
  await getDb().select().from(knowledgeLinks).orderBy(knowledgeLinks.id),
];

/** База тестовая (ADR 0004): убираем все записи и связи и загружаем демо заново. */
async function reset() {
  const db = getDb();
  await db.delete(auditLog).where(KNOWLEDGE_EVENTS);
  await db.delete(knowledgeLinks);
  await db.delete(knowledgeEntries);
  await seedDemoDataForTests(db, new Date());
}

const events = () =>
  getDb()
    .select({
      action: auditLog.action,
      entityType: auditLog.entityType,
      entityId: auditLog.entityId,
      actorMemberId: auditLog.actorMemberId,
      before: auditLog.before,
      after: auditLog.after,
    })
    .from(auditLog)
    .where(KNOWLEDGE_EVENTS)
    .orderBy(auditLog.createdAt);

const linksOf = async (id: string) => (await getKnowledgeEntryCard(id))?.links ?? [];
const titles = async (type: KnowledgeEntryType | null, query: string) =>
  (await getKnowledgeEntries({ type, query })).items.map(({ title }) => title);

beforeEach(reset);
afterAll(async () => {
  await reset();
  await closeDb();
});

describe("список", () => {
  it("без фильтров: все записи, новые сверху", async () => {
    const { items, total } = await getKnowledgeEntries({ type: null, query: "" });
    expect(total).toBe(11);
    expect(items).toHaveLength(11);
    expect(items[0]).toMatchObject({ id: IDS.simplifyPayment, authorName: "Никита" });
    const dates = items.map(({ createdAt }) => createdAt);
    expect(dates).toEqual([...dates].sort().reverse());
  });

  it("тип, поиск без учёта регистра и оба вместе; total не меняется", async () => {
    expect(await titles("metric", "")).toEqual([
      "Метрика: загрузка команды",
      "Метрика: конверсия оплаты",
    ]);
    expect(await titles(null, "КОНВЕРСИ")).toEqual([
      "Исследование: причины падения конверсии",
      "Метрика: конверсия оплаты",
    ]);
    expect(await getKnowledgeEntries({ type: "metric", query: "конверси" })).toMatchObject({
      items: [{ id: IDS.conversion }],
      total: 11,
    });
    expect(await titles("decision", "загрузка")).toEqual([]);
  });

  it("% и _ ищутся буквально", async () => {
    expect(await titles(null, "%")).toEqual(["Договорённость: не загружать людей выше 100%"]);
    expect(await titles(null, "_")).toEqual([]);
  });

  it("удалённой записи нет ни в списке, ни по ссылке, ни среди связей", async () => {
    await getDb()
      .update(knowledgeEntries)
      .set({ deletedAt: new Date() })
      .where(eq(knowledgeEntries.id, IDS.dropReasons));
    expect((await getKnowledgeEntries({ type: null, query: "" })).total).toBe(10);
    expect(await getKnowledgeEntryCard(IDS.dropReasons)).toBeNull();
    const linked = (await linksOf(IDS.simplifyPayment)).map(({ object }) => object.id);
    expect(linked).not.toContain(IDS.dropReasons);
    expect(linked).toHaveLength(3);
  });
});

describe("связи", () => {
  it("видны с обоих концов, у каждого своя сторона", async () => {
    const links = (await linksOf(IDS.simplifyPayment)).map(({ type, direction, object }) =>
      [type, direction, object.kind, object.title].join(" | "),
    );
    expect(links.sort()).toEqual([
      "affects | in | entry | Исследование: сравнение конкурентов",
      "affects | out | entry | Метрика: конверсия оплаты",
      "affects | out | task | Упростить экран оплаты",
      "based_on | out | entry | Исследование: причины падения конверсии",
    ]);
    expect((await linksOf(IDS.teamLoad)).map(({ object }) => object)).toContainEqual({
      kind: "agent",
      id: AGENT_IDS.planner,
      title: "Планировщик нагрузки",
    });
  });

  it.each([
    ["запись", IDS.simplifyPayment, link("based_on", IDS.dropReasons)],
    ["задача", IDS.simplifyPayment, link("affects", demoTaskId(1), "task")],
    ["агент", IDS.teamLoad, link("relates_to", AGENT_IDS.planner, "agent")],
  ])("дубль не добавляется и не пишется в журнал: %s", async (_name, entryId, duplicate) => {
    const before = await linksOf(entryId);
    expect(await addKnowledgeLink(entryId, duplicate, AS_ME)).toBe("duplicate");
    expect(await linksOf(entryId)).toEqual(before);
    expect(await events()).toEqual([]);
  });

  it("та же пара наоборот — дубль, с другим типом — новая связь", async () => {
    const back = IDS.simplifyPayment;
    expect(await addKnowledgeLink(IDS.dropReasons, link("based_on", back), AS_ME)).toBe(
      "duplicate",
    );
    expect(await addKnowledgeLink(IDS.dropReasons, link("relates_to", back), AS_ME)).toBe("added");
    expect(await linksOf(back)).toHaveLength(5);
  });

  it("два одновременных запроса создают одну связь", async () => {
    const results = await Promise.all([
      addKnowledgeLink(IDS.release, link("relates_to", IDS.weeklyReport), AS_ME),
      addKnowledgeLink(IDS.weeklyReport, link("relates_to", IDS.release), AS_ME),
    ]);
    expect(results.sort()).toEqual(["added", "duplicate"]);
    expect(await events()).toHaveLength(1);
  });

  it("с самой собой связать нельзя: отказывают и сервис, и база", async () => {
    expect(await addKnowledgeLink(IDS.release, link("relates_to", IDS.release), AS_ME)).toBe(
      "self",
    );
    const insert = (target: { targetEntryId?: string; targetTaskId?: string }) =>
      getDb()
        .insert(knowledgeLinks)
        .values({ type: "relates_to", sourceEntryId: IDS.release, ...target });
    await expect(insert({ targetEntryId: IDS.release })).rejects.toMatchObject({
      cause: { constraint: "knowledge_links_not_self" },
    });
    // Без цели и с двумя целями база тоже не принимает.
    const oneTarget = { cause: { constraint: "knowledge_links_one_target" } };
    await expect(insert({})).rejects.toMatchObject(oneTarget);
    await expect(
      insert({ targetEntryId: IDS.weeklyReport, targetTaskId: demoTaskId(1) }),
    ).rejects.toMatchObject(oneTarget);
  });

  it("нет записи или цели, цель удалена", async () => {
    const nowhere = randomUUID();
    expect(await addKnowledgeLink(nowhere, link("affects", IDS.release), AS_ME)).toBe("not_found");
    for (const kind of ["entry", "task", "agent"] as const) {
      const missing = link("affects", nowhere, kind);
      expect(await addKnowledgeLink(IDS.release, missing, AS_ME)).toBe("target_not_found");
    }
    await getDb()
      .update(tasks)
      .set({ deletedAt: new Date() })
      .where(eq(tasks.id, demoTaskId(3)));
    const toDeleted = link("affects", demoTaskId(3), "task");
    expect(await addKnowledgeLink(IDS.release, toDeleted, AS_ME)).toBe("target_not_found");
  });

  it("убранную связь можно добавить снова; с чужой страницы убрать нельзя", async () => {
    const incoming = (await linksOf(IDS.dropReasons)).find(({ direction }) => direction === "in");
    const id = incoming!.id;
    expect(await removeKnowledgeLink(IDS.release, id, AS_ME)).toBe("not_found");
    expect(await removeKnowledgeLink(IDS.dropReasons, id, AS_ME)).toBe("removed");
    expect(await removeKnowledgeLink(IDS.dropReasons, id, AS_ME)).toBe("not_found");
    expect(await linksOf(IDS.simplifyPayment)).toHaveLength(3);
    const again = link("based_on", IDS.dropReasons);
    expect(await addKnowledgeLink(IDS.simplifyPayment, again, AS_ME)).toBe("added");
    expect(await linksOf(IDS.simplifyPayment)).toHaveLength(4);
  });

  it("в вариантах для связи нет самой записи", async () => {
    const targets = await getLinkTargets(IDS.release);
    expect(targets.entry).toHaveLength(10);
    expect(targets.entry.map(({ id }) => id)).not.toContain(IDS.release);
    expect(targets.task.map(({ id }) => id)).toContain(demoTaskId(9));
    expect(targets.agent).toHaveLength(3);
  });
});

describe("граф", () => {
  const TODAY = toLocalIsoDate(new Date());
  const countKinds = ({ nodes }: Awaited<ReturnType<typeof getKnowledgeGraph>>) =>
    (["entry", "task", "agent"] as const).map(
      (kind) => nodes.filter((node) => node.kind === kind).length,
    );

  it("все записи, связанные с ними задачи и агенты, все связи", async () => {
    const graph = await getKnowledgeGraph(TODAY);
    expect(countKinds(graph)).toEqual([11, 7, 3]);
    expect(graph.edges).toHaveLength(21);
    expect(graph.nodes).toContainEqual(
      expect.objectContaining({ kind: "agent", id: AGENT_IDS.planner }),
    );
    expect(graph.edges).toContainEqual(
      expect.objectContaining({
        type: "affects",
        source: `entry:${IDS.simplifyPayment}`,
        target: `task:${demoTaskId(1)}`,
      }),
    );
  });

  it("убранной связи и удалённых объектов в графе нет", async () => {
    const [first] = await linksOf(IDS.weeklyReport);
    await removeKnowledgeLink(IDS.weeklyReport, first.id, AS_ME);
    await getDb()
      .update(tasks)
      .set({ deletedAt: new Date() })
      .where(eq(tasks.id, demoTaskId(3)));
    const graph = await getKnowledgeGraph(TODAY);
    // Вместе со связью ушёл агент отчётов: больше он ни с чем не связан.
    expect(countKinds(graph)).toEqual([11, 6, 2]);
    expect(graph.edges).toHaveLength(18);
  });
});

describe("разбор", () => {
  it("создаётся с одной проблемой, остальное дописывают позже; в журнале только изменения", async () => {
    const id = await createEntry(CASE, AS_ME);
    const card = await getKnowledgeEntryCard(id);
    expect(card).toMatchObject(CASE);
    expect(card).not.toHaveProperty("body");

    const finished = { ...CASE, actions: "Ускорили проверку", result: "Возврат за день" };
    expect(await updateKnowledgeEntry(id, finished, AS_ME)).toBe("updated");
    expect(await updateKnowledgeEntry(id, finished, AS_ME)).toBe("no_changes");
    expect(await getKnowledgeEntryCard(id)).toMatchObject(finished);
    expect(await events()).toMatchObject([
      { action: "created", before: null, after: { ...CASE, authorId: ME } },
      {
        action: "updated",
        before: { actions: null, result: null },
        after: { actions: "Ускорили проверку", result: "Возврат за день" },
      },
    ]);
  });

  it("в списке — начало полей, после правки новое; у остальных записей его нет", async () => {
    const id = await createEntry({ ...CASE, problem: "Раз\nДва" }, AS_ME);
    const excerpts = async () =>
      new Map(
        (await getKnowledgeEntries({ type: null, query: "" })).items.map((item) => [
          item.id,
          item.caseExcerpt,
        ]),
      );
    const before = await excerpts();
    expect(before.get(id)).toEqual({ problem: "Раз Два", actions: null, result: null });
    expect(before.get(IDS.release)).toBeNull();

    await updateKnowledgeEntry(id, { ...CASE, result: "Итог" }, AS_ME);
    expect((await excerpts()).get(id)).toEqual({
      problem: CASE.problem,
      actions: null,
      result: "Итог",
    });
  });

  it("поле можно снова очистить", async () => {
    const id = await createEntry({ ...CASE, result: "Рано радовались" }, AS_ME);
    expect(await updateKnowledgeEntry(id, CASE, AS_ME)).toBe("updated");
    expect(await getKnowledgeEntryCard(id)).toMatchObject({ result: null });
  });

  it("не превращается в обычную запись и наоборот: ничего не меняется", async () => {
    const before = await snapshot();
    expect(await updateKnowledgeEntry(IDS.caseMockups, INPUT, AS_ME)).toBe("type_locked");
    expect(await updateKnowledgeEntry(IDS.release, CASE, AS_ME)).toBe("type_locked");
    expect(await snapshot()).toEqual(before);
    expect(await events()).toEqual([]);
    // Между обычными типами менять можно, как и раньше.
    expect(await updateKnowledgeEntry(IDS.release, INPUT, AS_ME)).toBe("updated");
  });

  it("фильтр, связи и граф: в панели видна проблема", async () => {
    expect(await titles("case", "")).toEqual([
      "Разбор: макеты онбординга пришли в середине спринта",
      "Разбор: оплата не проходила с первого раза",
    ]);
    const id = await createEntry(CASE, AS_ME);
    expect(await addKnowledgeLink(id, link("affects", demoTaskId(4), "task"), AS_ME)).toBe("added");
    const { nodes } = await getKnowledgeGraph(toLocalIsoDate(new Date()));
    expect(nodes.find((node) => node.id === id)).toMatchObject({
      entryType: "case",
      excerpt: CASE.problem,
    });
  });

  it("база не принимает содержание чужого типа и пустые строки", async () => {
    const insert = (row: Partial<typeof knowledgeEntries.$inferInsert>) =>
      getDb()
        .insert(knowledgeEntries)
        .values({ title: "Т", type: "case", authorId: ME, ...row });
    const mismatch = { cause: { constraint: "knowledge_entries_content_matches_type" } };
    await expect(insert({})).rejects.toMatchObject(mismatch);
    await expect(insert({ body: "Текст" })).rejects.toMatchObject(mismatch);
    await expect(insert({ body: "Текст", problem: "П" })).rejects.toMatchObject(mismatch);
    await expect(insert({ type: "decision" })).rejects.toMatchObject(mismatch);
    await expect(insert({ type: "decision", body: "Текст", result: "Р" })).rejects.toMatchObject(
      mismatch,
    );
    const length = { cause: { constraint: "knowledge_entries_case_length" } };
    await expect(insert({ problem: "" })).rejects.toMatchObject(length);
    await expect(insert({ problem: "П", result: "" })).rejects.toMatchObject(length);
    await expect(insert({ problem: "П", actions: "я".repeat(5001) })).rejects.toMatchObject(length);
  });
});

describe("журнал", () => {
  it("создание и правка записи: автор прежний, в журнале только изменения", async () => {
    const id = await createEntry(INPUT, { memberId: MEMBER_IDS.alina, role: "member" });
    expect(await updateKnowledgeEntry(id, { ...INPUT, title: "Новое" }, AS_ME)).toBe("updated");
    expect(await getKnowledgeEntryCard(id)).toMatchObject({ title: "Новое", authorName: "Алина" });
    const common = { entityType: "knowledge_entry", entityId: id };
    expect(await events()).toEqual([
      {
        ...common,
        action: "created",
        actorMemberId: MEMBER_IDS.alina,
        before: null,
        after: { ...INPUT, authorId: MEMBER_IDS.alina },
      },
      {
        ...common,
        action: "updated",
        actorMemberId: ME,
        before: { title: INPUT.title },
        after: { title: "Новое" },
      },
    ]);
  });

  it("правка без изменений и правка несуществующей записи ничего не пишут", async () => {
    const id = await createEntry(INPUT, AS_ME);
    expect(await updateKnowledgeEntry(id, INPUT, AS_ME)).toBe("no_changes");
    expect(await updateKnowledgeEntry(randomUUID(), INPUT, AS_ME)).toBe("not_found");
    expect(await events()).toHaveLength(1);
  });

  it("добавление и удаление связи", async () => {
    await addKnowledgeLink(IDS.release, link("affects", demoTaskId(4), "task"), AS_ME);
    const added = (await linksOf(IDS.release)).find(({ object }) => object.id === demoTaskId(4))!;
    await removeKnowledgeLink(IDS.release, added.id, {
      memberId: MEMBER_IDS.artem,
      role: "member",
    });
    const fields = { type: "affects", sourceEntryId: IDS.release, targetTaskId: demoTaskId(4) };
    const common = { entityType: "knowledge_link", entityId: added.id };
    expect(await events()).toEqual([
      { ...common, action: "created", actorMemberId: ME, before: null, after: fields },
      {
        ...common,
        action: "deleted",
        actorMemberId: MEMBER_IDS.artem,
        before: fields,
        after: null,
      },
    ]);
  });

  it("наблюдатель получает отказ: ни записей, ни связей, ни событий в журнале", async () => {
    const viewer: Actor = { memberId: MEMBER_IDS.denis, role: "viewer" };
    const before = await snapshot();
    const [first] = await linksOf(IDS.release);

    expect(await createKnowledgeEntry(INPUT, viewer)).toEqual({ status: "forbidden" });
    expect(await createKnowledgeEntry(CASE, viewer)).toEqual({ status: "forbidden" });
    expect(await updateKnowledgeEntry(IDS.release, INPUT, viewer)).toBe("forbidden");
    expect(await updateKnowledgeEntry(IDS.caseMockups, CASE, viewer)).toBe("forbidden");
    expect(await addKnowledgeLink(IDS.release, link("affects", IDS.conversion), viewer)).toBe(
      "forbidden",
    );
    expect(await removeKnowledgeLink(IDS.release, first.id, viewer)).toBe("forbidden");

    expect(await snapshot()).toEqual(before);
    expect(await events()).toEqual([]);
  });

  it("журнал не записался — изменения тоже нет", async () => {
    const before = await snapshot();
    const [first] = await linksOf(IDS.release);
    const changes = [
      () => createKnowledgeEntry(INPUT, AS_ME),
      () => updateKnowledgeEntry(IDS.release, INPUT, AS_ME),
      () => addKnowledgeLink(IDS.release, link("affects", IDS.conversion), AS_ME),
      () => removeKnowledgeLink(IDS.release, first.id, AS_ME),
    ];
    for (const change of changes) {
      vi.mocked(auditRepository.insertAuditEvent).mockRejectedValueOnce(new Error("нет журнала"));
      await expect(change()).rejects.toThrow("нет журнала");
    }
    expect(await snapshot()).toEqual(before);
  });
});
