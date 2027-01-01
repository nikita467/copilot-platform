import { randomUUID } from "node:crypto";

import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { closeDb, getDb } from "@/lib/db/client";
import { loadLocalEnv } from "@/lib/db/load-env";
import * as auditRepository from "@/modules/audit/repository";
import { auditLog } from "@/modules/audit/schema";
import type { Actor } from "@/modules/auth/permissions";
import { reviewKnowledgeEntry, unreviewKnowledgeEntry } from "@/modules/knowledge/review-service";
import { knowledgeEntries } from "@/modules/knowledge/schema";
import {
  addKnowledgeLink,
  getKnowledgeEntries,
  getKnowledgeEntryCard,
  updateKnowledgeEntry,
} from "@/modules/knowledge/service";
import { demoTaskId, MEMBER_IDS } from "@/seed/demo-data";
import { KNOWLEDGE_IDS } from "@/seed/demo-knowledge";
import { seedDemoDataForTests } from "@/seed/test-seed";

// Работает с настоящей базой: pnpm test:db. Перезаписывает демо-данные, как pnpm db:seed.

// Журнал настоящий, но его можно один раз «сломать», чтобы проверить откат.
vi.mock("@/modules/audit/repository", async (importOriginal) => {
  const actual = await importOriginal<typeof auditRepository>();
  return { ...actual, insertAuditEvent: vi.fn(actual.insertAuditEvent) };
});

loadLocalEnv();

const OWNER: Actor = { memberId: MEMBER_IDS.nikita, role: "owner" };
const ID = randomUUID();
const TEXT = { title: "Договорённость о проверке", type: "agreement", body: "Текст" } as const;

async function addEntry(values: Partial<typeof knowledgeEntries.$inferInsert> = {}): Promise<void> {
  await getDb().delete(knowledgeEntries).where(eq(knowledgeEntries.id, ID));
  await getDb()
    .insert(knowledgeEntries)
    .values({ id: ID, ...TEXT, authorId: MEMBER_IDS.alina, ...values });
}

async function card() {
  const entry = await getKnowledgeEntryCard(ID);
  if (!entry) throw new Error("записи нет");
  return entry;
}

const review = async (actor = OWNER) => reviewKnowledgeEntry(ID, (await card()).version, actor);
const events = () =>
  getDb()
    .select({ before: auditLog.before, after: auditLog.after, by: auditLog.actorMemberId })
    .from(auditLog)
    .where(eq(auditLog.entityId, ID))
    .orderBy(auditLog.createdAt);

async function reset() {
  await getDb().delete(auditLog).where(eq(auditLog.entityId, ID));
  await seedDemoDataForTests(getDb(), new Date());
}

beforeEach(async () => {
  await reset();
  await addEntry();
});
afterAll(async () => {
  await reset();
  await getDb().delete(knowledgeEntries).where(eq(knowledgeEntries.id, ID));
  await closeDb();
});

describe("отметка", () => {
  it("видна на странице и в списке: кто и когда; в журнале одно событие", async () => {
    expect((await card()).review).toBeNull();
    expect(await review()).toBe("reviewed");

    const { review: saved } = await card();
    expect(saved).toMatchObject({ reviewerName: "Никита", isSelfReview: false });
    const { items } = await getKnowledgeEntries({ type: null, query: TEXT.title });
    expect(items.find(({ id }) => id === ID)?.review).toEqual(saved);
    expect(await events()).toEqual([
      {
        before: { reviewedAt: null, reviewedById: null, selfReview: null },
        after: {
          reviewedAt: saved?.reviewedAt,
          reviewedById: MEMBER_IDS.nikita,
          selfReview: false,
        },
        by: MEMBER_IDS.nikita,
      },
    ]);
  });

  it("свою запись проверить можно, но это помечено на экране и в журнале", async () => {
    await addEntry({ authorId: MEMBER_IDS.nikita });
    expect(await review()).toBe("reviewed");
    expect((await card()).review?.isSelfReview).toBe(true);
    expect((await events())[0].after).toMatchObject({ selfReview: true });
  });

  it("снимается владельцем; второй раз снимать нечего", async () => {
    await review();
    expect(await unreviewKnowledgeEntry(ID, OWNER)).toBe("unreviewed");
    expect((await card()).review).toBeNull();
    expect(await unreviewKnowledgeEntry(ID, OWNER)).toBe("not_reviewed");
    expect(await events()).toHaveLength(2);
  });

  it("два нажатия сразу — одна отметка и одно событие", async () => {
    const { version } = await card();
    const press = () => reviewKnowledgeEntry(ID, version, OWNER);
    expect((await Promise.all([press(), press()])).sort()).toEqual([
      "already_reviewed",
      "reviewed",
    ]);
    expect(await events()).toHaveLength(1);
  });
});

describe("правка записи", () => {
  it("снимает отметку, и это одно событие вместе с правкой", async () => {
    await review();
    const member: Actor = { memberId: MEMBER_IDS.alina, role: "member" };
    expect(await updateKnowledgeEntry(ID, { ...TEXT, body: "Новый" }, member)).toBe("updated");
    expect((await card()).review).toBeNull();
    const list = await events();
    expect(list).toHaveLength(2);
    expect(list[1]).toMatchObject({
      before: { body: "Текст", reviewedById: MEMBER_IDS.nikita, selfReview: false },
      after: { body: "Новый", reviewedAt: null, reviewedById: null, selfReview: null },
      by: MEMBER_IDS.alina,
    });
  });

  it("непроверенной записи: об отметке в журнале ни слова", async () => {
    await updateKnowledgeEntry(ID, { ...TEXT, body: "Новый" }, OWNER);
    expect((await events())[0].after).toEqual({ body: "Новый" });
  });

  it("без изменений и новая связь отметку не снимают", async () => {
    await review();
    expect(await updateKnowledgeEntry(ID, TEXT, OWNER)).toBe("no_changes");
    const target = { kind: "task", id: demoTaskId(1) } as const;
    expect(await addKnowledgeLink(ID, { type: "affects", target }, OWNER)).toBe("added");
    expect((await card()).review).not.toBeNull();
  });
});

describe("отказы ничего не меняют", () => {
  it("запись изменили, пока её читали", async () => {
    const { version } = await card();
    await updateKnowledgeEntry(ID, { ...TEXT, body: "Новый" }, OWNER);
    expect(await reviewKnowledgeEntry(ID, version, OWNER)).toBe("changed");
    expect((await card()).review).toBeNull();
    expect(await events()).toHaveLength(1);
  });

  it("разбор без результата; дописали — можно", async () => {
    const content = { type: "case", body: null, problem: "Проблема", actions: "Починили" } as const;
    await addEntry(content);
    expect(await review()).toBe("incomplete");
    expect(await events()).toEqual([]);
    await addEntry({ ...content, result: "Итог" });
    expect(await review()).toBe("reviewed");
  });

  it("удалённая запись", async () => {
    const { version } = await card();
    await addEntry({ deletedAt: new Date() });
    expect(await reviewKnowledgeEntry(ID, version, OWNER)).toBe("not_found");
    expect(await unreviewKnowledgeEntry(ID, OWNER)).toBe("not_found");
  });

  it.each(["member", "viewer"] as const)("роль %s", async (role) => {
    expect(await review({ ...OWNER, role })).toBe("forbidden");
    await review();
    expect(await unreviewKnowledgeEntry(ID, { ...OWNER, role })).toBe("forbidden");
    expect((await card()).review).not.toBeNull();
    expect(await events()).toHaveLength(1);
  });

  it("журнал не записался", async () => {
    vi.mocked(auditRepository.insertAuditEvent).mockRejectedValueOnce(new Error("журнал"));
    await expect(review()).rejects.toThrow("журнал");
    expect((await card()).review).toBeNull();
  });

  it("база не принимает отметку без человека и проверенный недописанный разбор", async () => {
    const reviewed = { reviewedAt: new Date(), reviewedById: MEMBER_IDS.nikita };
    await expect(addEntry({ reviewedAt: new Date() })).rejects.toThrow();
    await expect(
      addEntry({ type: "case", body: null, problem: "Проблема", ...reviewed }),
    ).rejects.toThrow();
  });
});

it("db:seed возвращает демо-отметки: одна есть, лишние сняты", async () => {
  const { caseComplaints, release } = KNOWLEDGE_IDS;
  const version = (await getKnowledgeEntryCard(release))?.version ?? "";
  expect(await reviewKnowledgeEntry(release, version, OWNER)).toBe("reviewed");
  await unreviewKnowledgeEntry(caseComplaints, OWNER);
  await seedDemoDataForTests(getDb(), new Date());
  expect((await getKnowledgeEntryCard(release))?.review).toBeNull();
  expect((await getKnowledgeEntryCard(caseComplaints))?.review).toMatchObject({
    reviewerName: "Никита",
    isSelfReview: false,
  });
});
