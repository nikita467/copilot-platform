import { and, asc, count, desc, eq, ilike, isNull, or } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { getDb, type DbExecutor, type DbTransaction } from "@/lib/db/client";
import { agents } from "@/modules/agents/schema";
import {
  knowledgeEntries,
  knowledgeLinks,
  type KnowledgeEntryRow,
  type KnowledgeLinkRow,
  type NewKnowledgeEntryRow,
  type NewKnowledgeLinkRow,
} from "@/modules/knowledge/schema";
import type { EntryColumns } from "@/modules/knowledge/entry-content";
import { NO_REVIEW, type ReviewColumns } from "@/modules/knowledge/entry-review";
import { CASE_TYPE, type KnowledgeEntryType, type LinkTarget } from "@/modules/knowledge/types";
import type { AnomalyRef } from "@/modules/metrics/types";
import { tasks } from "@/modules/tasks/schema";
import { teamMembers } from "@/modules/team/schema";

// Запросы к базе знаний — только здесь. Записи и связи с deleted_at не возвращаются.

/** reviewerName — null, если запись не проверена. */
export type EntryWithAuthor = KnowledgeEntryRow & {
  authorName: string;
  reviewerName: string | null;
};

const reviewer = alias(teamMembers, "reviewer");

/**
 * Записи, новые сверху. `titlePattern` — готовый шаблон ILIKE (см. toContainsPattern),
 * он уходит в базу параметром. null — без этого условия.
 */
export async function listEntries(
  type: KnowledgeEntryType | null,
  titlePattern: string | null,
): Promise<EntryWithAuthor[]> {
  const rows = await getDb()
    .select({
      entry: knowledgeEntries,
      authorName: teamMembers.fullName,
      reviewerName: reviewer.fullName,
    })
    .from(knowledgeEntries)
    .innerJoin(teamMembers, eq(knowledgeEntries.authorId, teamMembers.id))
    .leftJoin(reviewer, eq(knowledgeEntries.reviewedById, reviewer.id))
    .where(
      and(
        isNull(knowledgeEntries.deletedAt),
        type === null ? undefined : eq(knowledgeEntries.type, type),
        titlePattern === null ? undefined : ilike(knowledgeEntries.title, titlePattern),
      ),
    )
    .orderBy(desc(knowledgeEntries.createdAt), desc(knowledgeEntries.id));
  return rows.map(({ entry, ...names }) => ({ ...entry, ...names }));
}

export async function countEntries(): Promise<number> {
  const [row] = await getDb()
    .select({ total: count() })
    .from(knowledgeEntries)
    .where(isNull(knowledgeEntries.deletedAt));
  return row.total;
}

export async function findEntryWithAuthor(id: string): Promise<EntryWithAuthor | undefined> {
  const [row] = await getDb()
    .select({
      entry: knowledgeEntries,
      authorName: teamMembers.fullName,
      reviewerName: reviewer.fullName,
    })
    .from(knowledgeEntries)
    .innerJoin(teamMembers, eq(knowledgeEntries.authorId, teamMembers.id))
    .leftJoin(reviewer, eq(knowledgeEntries.reviewedById, reviewer.id))
    .where(and(eq(knowledgeEntries.id, id), isNull(knowledgeEntries.deletedAt)))
    .limit(1);
  if (!row) return undefined;
  const { entry, ...names } = row;
  return { ...entry, ...names };
}

/** Запись для изменения. Строка блокируется, чтобы две правки не затёрли друг друга. */
export async function findEntryForUpdate(
  tx: DbTransaction,
  id: string,
): Promise<KnowledgeEntryRow | undefined> {
  const [row] = await tx
    .select()
    .from(knowledgeEntries)
    .where(and(eq(knowledgeEntries.id, id), isNull(knowledgeEntries.deletedAt)))
    .limit(1)
    .for("update");
  return row;
}

export async function insertEntry(
  tx: DbTransaction,
  row: NewKnowledgeEntryRow,
): Promise<KnowledgeEntryRow> {
  const [inserted] = await tx.insert(knowledgeEntries).values(row).returning();
  return inserted;
}

/** Создаёт разбор аномалии. undefined — он уже есть: два одновременных запроса не создадут два. */
export async function insertAnomalyCase(
  tx: DbTransaction,
  row: NewKnowledgeEntryRow,
): Promise<KnowledgeEntryRow | undefined> {
  const [inserted] = await tx
    .insert(knowledgeEntries)
    .values(row)
    .onConflictDoNothing()
    .returning();
  return inserted;
}

export async function listAnomalyCases(anomalies: AnomalyRef[]): Promise<KnowledgeEntryRow[]> {
  const isOneOf = anomalies.map(({ product, key, day }) =>
    and(
      eq(knowledgeEntries.anomalyProduct, product),
      eq(knowledgeEntries.anomalyMetric, key),
      eq(knowledgeEntries.anomalyDay, day),
    ),
  );
  return getDb()
    .select()
    .from(knowledgeEntries)
    .where(and(isNull(knowledgeEntries.deletedAt), or(...isOneOf)));
}

/** Разборы, которые «Основаны на» этой задаче, старые сверху. */
export async function listTaskCases(
  taskId: string,
  executor: DbExecutor = getDb(),
): Promise<{ id: string; title: string }[]> {
  return executor
    .select({ id: knowledgeEntries.id, title: knowledgeEntries.title })
    .from(knowledgeLinks)
    .innerJoin(knowledgeEntries, eq(knowledgeLinks.sourceEntryId, knowledgeEntries.id))
    .where(
      and(
        eq(knowledgeLinks.targetTaskId, taskId),
        eq(knowledgeLinks.type, "based_on"),
        isNull(knowledgeLinks.deletedAt),
        eq(knowledgeEntries.type, CASE_TYPE),
        isNull(knowledgeEntries.deletedAt),
      ),
    )
    .orderBy(asc(knowledgeEntries.createdAt), asc(knowledgeEntries.id));
}

/** Меняет содержание и снимает «Проверено»: проверяли прежний текст. */
export async function updateEntryFields(
  tx: DbTransaction,
  id: string,
  patch: EntryColumns,
): Promise<void> {
  await tx
    .update(knowledgeEntries)
    .set({ ...patch, ...NO_REVIEW })
    .where(eq(knowledgeEntries.id, id));
}

export async function updateEntryReview(
  tx: DbTransaction,
  id: string,
  review: ReviewColumns,
): Promise<void> {
  await tx.update(knowledgeEntries).set(review).where(eq(knowledgeEntries.id, id));
}

const sourceEntry = alias(knowledgeEntries, "source_entry");
const targetEntry = alias(knowledgeEntries, "target_entry");

/**
 * Связи записи в обе стороны, старые сверху, с названиями обоих концов.
 * Название null — у связи нет такой цели или её удалили.
 */
export async function listEntryLinks(entryId: string) {
  return getDb()
    .select({
      link: knowledgeLinks,
      sourceTitle: sourceEntry.title,
      entryTitle: targetEntry.title,
      taskTitle: tasks.title,
      agentName: agents.name,
    })
    .from(knowledgeLinks)
    .leftJoin(
      sourceEntry,
      and(eq(knowledgeLinks.sourceEntryId, sourceEntry.id), isNull(sourceEntry.deletedAt)),
    )
    .leftJoin(
      targetEntry,
      and(eq(knowledgeLinks.targetEntryId, targetEntry.id), isNull(targetEntry.deletedAt)),
    )
    .leftJoin(tasks, and(eq(knowledgeLinks.targetTaskId, tasks.id), isNull(tasks.deletedAt)))
    .leftJoin(agents, and(eq(knowledgeLinks.targetAgentId, agents.id), isNull(agents.deletedAt)))
    .where(
      and(
        isNull(knowledgeLinks.deletedAt),
        or(eq(knowledgeLinks.sourceEntryId, entryId), eq(knowledgeLinks.targetEntryId, entryId)),
      ),
    )
    .orderBy(asc(knowledgeLinks.createdAt), asc(knowledgeLinks.id));
}

export type EntryLinkRow = Awaited<ReturnType<typeof listEntryLinks>>[number];

/** Все связи, старые сверху. Концы связи могут быть удалены: это проверяет тот, кто строит граф. */
export async function listLinks(): Promise<KnowledgeLinkRow[]> {
  return getDb()
    .select()
    .from(knowledgeLinks)
    .where(isNull(knowledgeLinks.deletedAt))
    .orderBy(asc(knowledgeLinks.createdAt), asc(knowledgeLinks.id));
}

/** Есть ли неудалённая запись. */
export async function findEntryId(id: string): Promise<string | null> {
  const [row] = await getDb()
    .select({ id: knowledgeEntries.id })
    .from(knowledgeEntries)
    .where(and(eq(knowledgeEntries.id, id), isNull(knowledgeEntries.deletedAt)))
    .limit(1);
  return row?.id ?? null;
}

/** Есть ли неудалённая цель для связи. */
export async function linkTargetExists(
  tx: DbTransaction,
  { kind, id }: LinkTarget,
): Promise<boolean> {
  const table = { entry: knowledgeEntries, task: tasks, agent: agents }[kind];
  const rows = await tx
    .select({ id: table.id })
    .from(table)
    .where(and(eq(table.id, id), isNull(table.deletedAt)))
    .limit(1);
  return rows.length > 0;
}

/**
 * Добавляет связь. undefined — такая уже есть: дубль отсекают уникальные индексы,
 * поэтому это работает и при двух одновременных запросах.
 */
export async function insertLink(
  tx: DbTransaction,
  row: NewKnowledgeLinkRow,
): Promise<KnowledgeLinkRow | undefined> {
  const [inserted] = await tx.insert(knowledgeLinks).values(row).onConflictDoNothing().returning();
  return inserted;
}

/** Помечает связь удалённой. undefined — у этой записи такой связи нет. */
export async function softDeleteLink(
  tx: DbTransaction,
  entryId: string,
  linkId: string,
): Promise<KnowledgeLinkRow | undefined> {
  const [deleted] = await tx
    .update(knowledgeLinks)
    .set({ deletedAt: new Date() })
    .where(
      and(
        eq(knowledgeLinks.id, linkId),
        isNull(knowledgeLinks.deletedAt),
        or(eq(knowledgeLinks.sourceEntryId, entryId), eq(knowledgeLinks.targetEntryId, entryId)),
      ),
    )
    .returning();
  return deleted;
}
