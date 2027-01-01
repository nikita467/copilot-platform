import type { AgentStatus } from "@/modules/agents/types";
import {
  KNOWLEDGE_LINK_TYPES,
  LINK_TARGET_KINDS,
  type KnowledgeEntryType,
  type KnowledgeLinkType,
  type LinkTarget,
  type LinkTargetKind,
} from "@/modules/knowledge/types";
import type { DisplayStatus } from "@/modules/tasks/task-status";

// Граф базы знаний: чистые функции без базы, поэтому их используют и сервис, и браузер.

/** Запись, задача или агент — с тем, что показывает боковая панель. */
export type GraphObject = { id: string; title: string } & (
  | {
      kind: "entry";
      entryType: KnowledgeEntryType;
      authorName: string;
      /** Время в ISO. */
      createdAt: string;
      excerpt: string;
    }
  | { kind: "task"; displayStatus: DisplayStatus; assigneeName: string | null }
  | { kind: "agent"; status: AgentStatus; role: string }
);

/** key — уникальное имя узла в графе: id разных таблиц в теории могут совпасть. */
export type GraphNode = GraphObject & { key: string };

/** Стрелка. source и target — key узлов. */
export type GraphEdge = { id: string; type: KnowledgeLinkType; source: string; target: string };

export type KnowledgeGraph = { nodes: GraphNode[]; edges: GraphEdge[] };

/** Связь из базы: начинается всегда в записи. */
export type GraphLink = {
  id: string;
  type: KnowledgeLinkType;
  sourceEntryId: string;
  target: LinkTarget;
};

export const toNodeKey = ({ kind, id }: LinkTarget): string => `${kind}:${id}`;

/**
 * Порядок колонок слева направо: сначала факты, потом то, что из них решили, потом работа.
 * Записи разложены по своим типам: в одной колонке стрелки между ними легли бы друг на друга.
 */
export const GRAPH_COLUMNS = [
  "metric",
  "research",
  "case",
  "decision",
  "agreement",
  "task",
  "agent",
] as const satisfies readonly (KnowledgeEntryType | LinkTargetKind)[];
export type GraphColumn = (typeof GRAPH_COLUMNS)[number];

export const getColumn = (node: GraphObject): GraphColumn =>
  node.kind === "entry" ? node.entryType : node.kind;

const compareText = (a: string, b: string) => a.localeCompare(b, "ru");

/** По колонкам, внутри по названию. key — чтобы порядок одинаковых названий не менялся. */
const compareNodes = (a: GraphNode, b: GraphNode) =>
  GRAPH_COLUMNS.indexOf(getColumn(a)) - GRAPH_COLUMNS.indexOf(getColumn(b)) ||
  compareText(a.title, b.title) ||
  compareText(a.key, b.key);

/** Одинаковый у дублей. Направление не важно, как и в уникальных индексах базы (ADR 0007). */
const toEdgeIdentity = ({ type, source, target }: GraphEdge) =>
  [type, ...[source, target].sort()].join("|");

/**
 * Узлы и рёбра без дублей, в постоянном порядке.
 * Записи попадают в граф все, задачи и агенты — только связанные: иначе граф утонет в задачах.
 * Связь, у которой нет одного из концов (его удалили), пропускаем.
 */
export function buildKnowledgeGraph(objects: GraphObject[], links: GraphLink[]): KnowledgeGraph {
  const nodes = new Map<string, GraphNode>();
  for (const object of objects) {
    const key = toNodeKey(object);
    if (!nodes.has(key)) nodes.set(key, { ...object, key });
  }

  const edges = new Map<string, GraphEdge>();
  for (const { id, type, sourceEntryId, target: linkTarget } of links) {
    const source = toNodeKey({ kind: "entry", id: sourceEntryId });
    const target = toNodeKey(linkTarget);
    if (source === target || !nodes.has(source) || !nodes.has(target)) continue;
    const edge = { id, type, source, target };
    const identity = toEdgeIdentity(edge);
    if (!edges.has(identity)) edges.set(identity, edge);
  }

  const linked = new Set([...edges.values()].flatMap(({ source, target }) => [source, target]));
  const sortedNodes = [...nodes.values()]
    .filter(({ kind, key }) => kind === "entry" || linked.has(key))
    .sort(compareNodes);
  return { nodes: sortedNodes, edges: sortEdges([...edges.values()], sortedNodes) };
}

/** Рёбра в том же порядке, что и узлы: так их читают в таблице «Связи списком». */
function sortEdges(edges: GraphEdge[], nodes: GraphNode[]): GraphEdge[] {
  const order = new Map(nodes.map(({ key }, index) => [key, index]));
  const rank = (edge: GraphEdge) => [
    order.get(edge.source) ?? 0,
    KNOWLEDGE_LINK_TYPES.indexOf(edge.type),
    order.get(edge.target) ?? 0,
  ];
  return edges.sort((a, b) => {
    const [left, right] = [rank(a), rank(b)];
    const index = left.findIndex((value, i) => value !== right[i]);
    return index === -1 ? 0 : left[index] - right[index];
  });
}

/** Оставляет узлы выбранных видов и стрелки, у которых видны оба конца. */
export function filterGraph(
  { nodes, edges }: KnowledgeGraph,
  kinds: readonly LinkTargetKind[],
): KnowledgeGraph {
  if (kinds.length === LINK_TARGET_KINDS.length) return { nodes, edges };
  const visible = nodes.filter(({ kind }) => kinds.includes(kind));
  const keys = new Set(visible.map(({ key }) => key));
  return {
    nodes: visible,
    edges: edges.filter(({ source, target }) => keys.has(source) && keys.has(target)),
  };
}
