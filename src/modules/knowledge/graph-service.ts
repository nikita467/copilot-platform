import { listAgents } from "@/modules/agents/repository";
import type { AgentRow } from "@/modules/agents/schema";
import {
  buildKnowledgeGraph,
  type GraphLink,
  type GraphObject,
  type KnowledgeGraph,
} from "@/modules/knowledge/graph";
import { fromTargetColumns } from "@/modules/knowledge/link-target";
import { listEntries, listLinks, type EntryWithAuthor } from "@/modules/knowledge/repository";
import type { KnowledgeLinkRow } from "@/modules/knowledge/schema";
import { listTasksWithAssignee, type TaskWithAssignee } from "@/modules/tasks/repository";
import { getDisplayStatus } from "@/modules/tasks/task-status";

// Смотреть граф могут все роли, как и список (ADR 0012).

/** Сколько символов текста записи видно в боковой панели. Целиком он на странице записи. */
export const EXCERPT_MAX_LENGTH = 200;

/** Начало текста. Режем по символам, а не по кодам, чтобы не разрезать эмодзи. */
export function toExcerpt(body: string): string {
  const symbols = [...body];
  if (symbols.length <= EXCERPT_MAX_LENGTH) return body;
  return `${symbols.slice(0, EXCERPT_MAX_LENGTH).join("").trimEnd()}…`;
}

const fromEntry = (entry: EntryWithAuthor): GraphObject => ({
  kind: "entry",
  id: entry.id,
  title: entry.title,
  entryType: entry.type,
  authorName: entry.authorName,
  createdAt: entry.createdAt.toISOString(),
  excerpt: toExcerpt(entry.body),
});

const fromTask = (task: TaskWithAssignee, today: string): GraphObject => ({
  kind: "task",
  id: task.id,
  title: task.title,
  displayStatus: getDisplayStatus(task, today),
  assigneeName: task.assigneeName,
});

const fromAgent = ({ id, name, status, role }: AgentRow): GraphObject => ({
  kind: "agent",
  id,
  title: name,
  status,
  role,
});

function toGraphLinks(rows: KnowledgeLinkRow[]): GraphLink[] {
  return rows.flatMap((row) => {
    const target = fromTargetColumns(row);
    return target ? [{ id: row.id, type: row.type, sourceEntryId: row.sourceEntryId, target }] : [];
  });
}

/** Весь граф базы знаний. `today` — YYYY-MM-DD, от неё считается «Просрочено» у задач. */
export async function getKnowledgeGraph(today: string): Promise<KnowledgeGraph> {
  const [entries, tasks, agents, links] = await Promise.all([
    listEntries(null, null),
    listTasksWithAssignee(),
    listAgents(),
    listLinks(),
  ]);
  const objects = [
    ...entries.map(fromEntry),
    ...tasks.map((task) => fromTask(task, today)),
    ...agents.map(fromAgent),
  ];
  return buildKnowledgeGraph(objects, toGraphLinks(links));
}
