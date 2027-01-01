import { withTransaction, type DbTransaction } from "@/lib/db/client";
import { listAgents } from "@/modules/agents/repository";
import { can, type Actor } from "@/modules/auth/permissions";
import { recordAuditEvent } from "@/modules/audit/service";
import type { AuditEventInput } from "@/modules/audit/types";
import { fromAnomalyColumns } from "@/modules/knowledge/anomaly-case";
import { toAuditFields, toEntryColumns, toEntryContent } from "@/modules/knowledge/entry-content";
import type { EntryInput } from "@/modules/knowledge/entry-form-schema";
import { isSelfReview, NO_REVIEW, toReviewAuditFields } from "@/modules/knowledge/entry-review";
import { toCaseExcerpt } from "@/modules/knowledge/excerpt";
import type { LinkInput } from "@/modules/knowledge/link-form-schema";
import { toTargetColumns } from "@/modules/knowledge/link-target";
import {
  countEntries,
  findEntryId,
  findEntryForUpdate,
  findEntryWithAuthor,
  insertEntry,
  insertLink,
  linkTargetExists,
  listEntries,
  listEntryLinks,
  softDeleteLink,
  updateEntryFields,
  type EntryLinkRow,
  type EntryWithAuthor,
} from "@/modules/knowledge/repository";
import type { KnowledgeLinkRow } from "@/modules/knowledge/schema";
import {
  CASE_TYPE,
  type EntryReview,
  type KnowledgeEntryCard,
  type KnowledgeEntryListItem,
  type KnowledgeEntryType,
  type KnowledgeLink,
  type LinkedObject,
  type LinkTargets,
} from "@/modules/knowledge/types";
import { toContainsPattern } from "@/modules/search/like-pattern";
import { listTasks } from "@/modules/tasks/repository";

// Каждое изменение и его событие в журнале — в одной транзакции: сохранится всё или ничего.
// Права (ADR 0012): смотрят все роли, меняют владелец и участник (knowledge.edit).

function toReview(row: EntryWithAuthor): EntryReview | null {
  const { authorId, reviewedAt, reviewedById, reviewerName } = row;
  if (reviewedAt === null || reviewedById === null || reviewerName === null) return null;
  return {
    reviewerName,
    reviewedAt: reviewedAt.toISOString(),
    isSelfReview: isSelfReview(authorId, reviewedById),
  };
}

const toHead = (row: EntryWithAuthor) => ({
  id: row.id,
  title: row.title,
  type: row.type,
  authorName: row.authorName,
  createdAt: row.createdAt.toISOString(),
  review: toReview(row),
});

const toListItem = (row: EntryWithAuthor): KnowledgeEntryListItem => ({
  ...toHead(row),
  caseExcerpt: toCaseExcerpt(toEntryContent(row)),
});

type EntryFilter = { type: KnowledgeEntryType | null; query: string };

/** Записи по типу и названию, новые сверху. total — сколько записей всего, без фильтров. */
export async function getKnowledgeEntries({
  type,
  query,
}: EntryFilter): Promise<{ items: KnowledgeEntryListItem[]; total: number }> {
  const pattern = query === "" ? null : toContainsPattern(query);
  const [rows, total] = await Promise.all([listEntries(type, pattern), countEntries()]);
  return { items: rows.map(toListItem), total };
}

/** Второй конец связи. null — его удалили, и переходить некуда. */
function getOtherEnd(
  row: EntryLinkRow,
  direction: KnowledgeLink["direction"],
): LinkedObject | null {
  const { link } = row;
  const ends: [LinkedObject["kind"], string | null, string | null][] =
    direction === "in"
      ? [["entry", link.sourceEntryId, row.sourceTitle]]
      : [
          ["entry", link.targetEntryId, row.entryTitle],
          ["task", link.targetTaskId, row.taskTitle],
          ["agent", link.targetAgentId, row.agentName],
        ];
  for (const [kind, id, title] of ends) {
    if (id !== null && title !== null) return { kind, id, title };
  }
  return null;
}

function toLinks(rows: EntryLinkRow[], entryId: string): KnowledgeLink[] {
  return rows.flatMap((row) => {
    const direction = row.link.sourceEntryId === entryId ? "out" : "in";
    const object = getOtherEnd(row, direction);
    return object ? [{ id: row.link.id, type: row.link.type, direction, object }] : [];
  });
}

/** Запись и её связи в обе стороны. null — записи нет. */
export async function getKnowledgeEntryCard(id: string): Promise<KnowledgeEntryCard | null> {
  const [row, links] = await Promise.all([findEntryWithAuthor(id), listEntryLinks(id)]);
  if (!row) return null;
  return {
    ...toHead(row),
    ...toEntryContent(row),
    links: toLinks(links, id),
    authorId: row.authorId,
    anomaly: fromAnomalyColumns(row),
    version: row.updatedAt.toISOString(),
  };
}

/** Есть ли такая запись. Нужно экскурсии (ADR 0017). */
export async function knowledgeEntryExists(id: string): Promise<boolean> {
  return (await findEntryId(id)) !== null;
}

type TargetOption = LinkTargets["entry"][number];
const byTitle = (a: TargetOption, b: TargetOption) => a.title.localeCompare(b.title, "ru");

/** С чем можно связать запись, по алфавиту. Самой записи в списке нет. */
export async function getLinkTargets(entryId: string): Promise<LinkTargets> {
  const [entries, tasks, agents] = await Promise.all([
    listEntries(null, null),
    listTasks(),
    listAgents(),
  ]);
  return {
    entry: entries
      .filter(({ id }) => id !== entryId)
      .map(({ id, title }) => ({ id, title }))
      .sort(byTitle),
    task: tasks.map(({ id, title }) => ({ id, title })).sort(byTitle),
    agent: agents.map(({ id, name }) => ({ id, title: name })).sort(byTitle),
  };
}

type HumanEvent = Pick<AuditEventInput, "action" | "entityType" | "entityId" | "before" | "after">;

const recordHumanEvent = (tx: DbTransaction, actorMemberId: string, event: HumanEvent) =>
  recordAuditEvent({ actorType: "human", actorMemberId, ...event }, tx);

// Менять базу знаний могут владелец и участник (knowledge.edit). Роль проверяем до транзакции:
// при отказе в базу ничего не пишется.
const canEdit = (actor: Actor) => can(actor.role, "knowledge.edit");

export type CreateEntryResult = { status: "created"; id: string } | { status: "forbidden" };

/** Создаёт запись от имени человека и возвращает её id. Вход уже проверен схемой. */
export async function createKnowledgeEntry(
  input: EntryInput,
  actor: Actor,
): Promise<CreateEntryResult> {
  if (!canEdit(actor)) return { status: "forbidden" };
  const { id } = await withTransaction((tx) =>
    createKnowledgeEntryInTransaction(tx, input, actor.memberId),
  );
  return { status: "created", id };
}

/**
 * То же внутри чужой транзакции: например, вместе со связью «запись из комнаты».
 * Права здесь не проверяются: это делает тот, кто открыл транзакцию.
 */
export async function createKnowledgeEntryInTransaction(
  tx: DbTransaction,
  input: EntryInput,
  memberId: string,
): Promise<{ id: string }> {
  const entry = await insertEntry(tx, { ...toEntryColumns(input), authorId: memberId });
  await recordHumanEvent(tx, memberId, {
    action: "created",
    entityType: "knowledge_entry",
    entityId: entry.id,
    before: null,
    after: { ...toAuditFields(entry), authorId: entry.authorId },
  });
  return { id: entry.id };
}

/** type_locked — разбор нельзя сделать обычной записью и наоборот: их поля не совпадают. */
export type UpdateEntryResult =
  "updated" | "not_found" | "no_changes" | "type_locked" | "forbidden";

/**
 * Меняет запись и снимает «Проверено» (ADR 0026). Автор остаётся прежним.
 * Если ничего не поменялось, в базу ничего не пишется и отметка остаётся.
 */
export async function updateKnowledgeEntry(
  id: string,
  input: EntryInput,
  actor: Actor,
): Promise<UpdateEntryResult> {
  if (!canEdit(actor)) return "forbidden";
  return withTransaction(async (tx) => {
    const entry = await findEntryForUpdate(tx, id);
    if (!entry) return "not_found";

    if ((entry.type === CASE_TYPE) !== (input.type === CASE_TYPE)) return "type_locked";

    const columns = toEntryColumns(input);
    const changed = (Object.keys(columns) as (keyof typeof columns)[]).some(
      (key) => entry[key] !== columns[key],
    );
    if (!changed) return "no_changes";

    await updateEntryFields(tx, id, columns);
    await recordHumanEvent(tx, actor.memberId, {
      action: "updated",
      entityType: "knowledge_entry",
      entityId: id,
      // Поля отметки попадут в журнал, только если она была: одинаковые он отбрасывает.
      before: { ...toAuditFields(entry), ...toReviewAuditFields(entry) },
      after: {
        ...toAuditFields(columns),
        ...toReviewAuditFields({ ...NO_REVIEW, authorId: entry.authorId }),
      },
    });
    return "updated";
  });
}

/** Поля связи для журнала: откуда, куда и тип. Пустые цели не пишем. */
function toLinkFields(link: KnowledgeLinkRow) {
  const { type, sourceEntryId, targetEntryId, targetTaskId, targetAgentId } = link;
  return {
    type,
    sourceEntryId,
    ...(targetEntryId && { targetEntryId }),
    ...(targetTaskId && { targetTaskId }),
    ...(targetAgentId && { targetAgentId }),
  };
}

export type AddLinkResult =
  "added" | "not_found" | "self" | "duplicate" | "target_not_found" | "forbidden";

/**
 * Связь и её событие внутри чужой транзакции. Права и то, что оба конца существуют,
 * проверяет тот, кто открыл транзакцию.
 */
export async function addLinkInTransaction(
  tx: DbTransaction,
  entryId: string,
  { type, target }: LinkInput,
  memberId: string,
): Promise<"added" | "duplicate"> {
  const link = await insertLink(tx, { type, sourceEntryId: entryId, ...toTargetColumns(target) });
  if (!link) return "duplicate";
  await recordHumanEvent(tx, memberId, {
    action: "created",
    entityType: "knowledge_link",
    entityId: link.id,
    before: null,
    after: toLinkFields(link),
  });
  return "added";
}

/** Связывает запись с другой записью, задачей или агентом. */
export async function addKnowledgeLink(
  entryId: string,
  input: LinkInput,
  actor: Actor,
): Promise<AddLinkResult> {
  const { target } = input;
  if (!canEdit(actor)) return "forbidden";
  if (target.kind === "entry" && target.id === entryId) return "self";

  return withTransaction(async (tx) => {
    if (!(await linkTargetExists(tx, { kind: "entry", id: entryId }))) return "not_found";
    if (!(await linkTargetExists(tx, target))) return "target_not_found";
    return addLinkInTransaction(tx, entryId, input, actor.memberId);
  });
}

export type RemoveLinkResult = "removed" | "not_found" | "forbidden";

/** Убирает связь. Можно с любого из двух концов, но не со страницы чужой записи. */
export async function removeKnowledgeLink(
  entryId: string,
  linkId: string,
  actor: Actor,
): Promise<RemoveLinkResult> {
  if (!canEdit(actor)) return "forbidden";
  return withTransaction(async (tx) => {
    const link = await softDeleteLink(tx, entryId, linkId);
    if (!link) return "not_found";

    await recordHumanEvent(tx, actor.memberId, {
      action: "deleted",
      entityType: "knowledge_link",
      entityId: linkId,
      before: toLinkFields(link),
      after: null,
    });
    return "removed";
  });
}
