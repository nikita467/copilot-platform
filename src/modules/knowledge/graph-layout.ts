import {
  getColumn,
  GRAPH_COLUMNS,
  type GraphEdge,
  type GraphNode,
  type KnowledgeGraph,
} from "@/modules/knowledge/graph";
import {
  COLUMN_GAP,
  NODE_HEIGHT,
  NODE_WIDTH,
  type PlacedNode,
  type Point,
  ROW_GAP,
} from "@/modules/knowledge/graph-geometry";
import { routeEdges, type RoutedEdge } from "@/modules/knowledge/graph-routes";

export { NODE_HEIGHT, NODE_WIDTH };

// Раскладка графа: колонки по типам. Одни и те же данные всегда дают одну и ту же картинку.

export type PlacedEdge = RoutedEdge;
export type GraphLayout = { nodes: PlacedNode[]; edges: PlacedEdge[] };

const columnHeight = (count: number) => count * NODE_HEIGHT + (count - 1) * ROW_GAP;

/** Середина узла по вертикали: строка `row` в колонке из `count` узлов, колонки по центру. */
function rowCenter(row: number, count: number, tallest: number): number {
  const top = (tallest - columnHeight(count)) / 2;
  return top + row * (NODE_HEIGHT + ROW_GAP) + NODE_HEIGHT / 2;
}

function toNeighbours(edges: GraphEdge[]): Map<string, string[]> {
  const neighbours = new Map<string, string[]>();
  for (const { source, target } of edges) {
    neighbours.set(source, [...(neighbours.get(source) ?? []), target]);
    neighbours.set(target, [...(neighbours.get(target) ?? []), source]);
  }
  return neighbours;
}

/**
 * Порядок внутри колонок: узел встаёт поближе к тем, с кем связан, — так меньше пересечений.
 * Два прохода, слева направо и обратно. Без связей с той стороны узел остаётся на месте.
 */
function orderColumns(columns: GraphNode[][], edges: GraphEdge[]): GraphNode[][] {
  const neighbours = toNeighbours(edges);
  const tallest = Math.max(0, ...columns.map(({ length }) => columnHeight(length)));
  const centers = new Map<string, number>();
  const columnOf = new Map<string, number>();
  const placeColumn = (column: GraphNode[], index: number) =>
    column.forEach(({ key }, row) => {
      centers.set(key, rowCenter(row, column.length, tallest));
      columnOf.set(key, index);
    });
  columns.forEach(placeColumn);

  const sweep = (indexes: number[], isSide: (other: number, own: number) => boolean) => {
    for (const index of indexes) {
      const keyOf = ({ key }: GraphNode) => {
        const side = (neighbours.get(key) ?? []).filter((other) =>
          isSide(columnOf.get(other) ?? index, index),
        );
        if (side.length === 0) return centers.get(key) ?? 0;
        return side.reduce((sum, other) => sum + (centers.get(other) ?? 0), 0) / side.length;
      };
      const keys = new Map(columns[index].map((node) => [node.key, keyOf(node)]));
      // Сортировка устойчивая: при равных ключах порядок по названию сохраняется.
      columns[index] = columns[index].toSorted((a, b) => keys.get(a.key)! - keys.get(b.key)!);
      placeColumn(columns[index], index);
    }
  };
  const indexes = columns.map((_, index) => index);
  sweep(indexes.slice(1), (other, own) => other < own);
  sweep(indexes.toReversed().slice(1), (other, own) => other > own);
  return columns;
}

/** Колонки без пустых, каждая по центру самой высокой. */
function placeNodes(nodes: GraphNode[], edges: GraphEdge[]): PlacedNode[] {
  const columns = GRAPH_COLUMNS.map((column) =>
    nodes.filter((node) => getColumn(node) === column),
  ).filter((column) => column.length > 0);
  const tallest = Math.max(0, ...columns.map(({ length }) => columnHeight(length)));

  return orderColumns(columns, edges).flatMap((column, columnIndex) =>
    column.map((node, row) => ({
      node,
      position: {
        x: columnIndex * (NODE_WIDTH + COLUMN_GAP),
        y: rowCenter(row, column.length, tallest) - NODE_HEIGHT / 2,
      },
    })),
  );
}

/** Расставляет узлы и стрелки с подписями. `getText` — подпись стрелки. */
export function layoutGraph(
  { nodes, edges }: KnowledgeGraph,
  getText: (edge: GraphEdge) => string,
): GraphLayout {
  const placedNodes = placeNodes(nodes, edges);
  return { nodes: placedNodes, edges: routeEdges(placedNodes, edges, getText) };
}

/** Мельче текст в узлах уже не прочитать. */
const MIN_START_ZOOM = 0.75;
const START_PADDING = 24;

type Size = { width: number; height: number };

/**
 * С чего открывается граф: целиком, если он помещается читаемым, иначе с первой колонки.
 * По вертикали — всегда по центру: колонки выровнены по нему.
 */
export function getStartViewport({ nodes }: GraphLayout, size: Size): Point & { zoom: number } {
  const width = Math.max(0, ...nodes.map(({ position }) => position.x + NODE_WIDTH));
  const height = Math.max(0, ...nodes.map(({ position }) => position.y + NODE_HEIGHT));
  if (width === 0 || height === 0) return { x: 0, y: 0, zoom: 1 };
  const fit = Math.min(
    (size.width - 2 * START_PADDING) / width,
    (size.height - 2 * START_PADDING) / height,
  );
  const zoom = Math.min(1, Math.max(MIN_START_ZOOM, fit));
  return {
    x: Math.max(START_PADDING, (size.width - width * zoom) / 2),
    y: (size.height - height * zoom) / 2,
    zoom,
  };
}
