import type { GraphEdge } from "@/modules/knowledge/graph";
import {
  COLUMN_GAP,
  NODE_HEIGHT,
  NODE_WIDTH,
  type PlacedNode,
  type Point,
} from "@/modules/knowledge/graph-geometry";

// Маршруты стрелок и места подписей. Стрелка в дальнюю колонку идёт по промежутку между узлами,
// а не под ними: иначе не понять, где она кончается.

/** Расстояние между стрелками, которые соединяют одну и ту же пару узлов. */
const LANE_GAP = 16;
/** Сколько места оставить между стрелкой и узлом, мимо которого она проходит. */
const PASS_MARGIN = 12;
const LABEL_HEIGHT = 24;
const LABEL_PADDING = 16;
/** Средняя ширина буквы подписи: для текста 12 px — с запасом. */
const LABEL_CHAR_WIDTH = 7;

type Box = Point & { width: number; height: number };
type Segment = [Point, Point, Point, Point];

export type RoutedEdge = {
  edge: GraphEdge;
  text: string;
  /** Кривая в формате SVG path. */
  path: string;
  /** Середина подписи. Лежит на кривой. */
  label: Point;
};

/** Колонка: левый край и вертикальные отрезки, занятые узлами. */
type Column = { x: number; spans: [number, number][] };

function toColumns(nodes: PlacedNode[]): Column[] {
  const byX = Map.groupBy(nodes, ({ position }) => position.x);
  return [...byX]
    .map(([x, column]) => ({
      x,
      spans: column
        .map(({ position: { y } }): [number, number] => [y, y + NODE_HEIGHT])
        .sort(([a], [b]) => a - b),
    }))
    .sort((a, b) => a.x - b.x);
}

/** Ближайшая к `wanted` высота, на которой стрелка не задевает узлы колонки. */
function findPass({ spans }: Column, wanted: number): number {
  const blocked = spans.find(
    ([top, bottom]) => wanted > top - PASS_MARGIN && wanted < bottom + PASS_MARGIN,
  );
  if (!blocked) return wanted;
  const candidates = spans
    .flatMap(([top, bottom]) => [top - PASS_MARGIN, bottom + PASS_MARGIN])
    .filter(
      (y) => !spans.some(([top, bottom]) => y > top - PASS_MARGIN && y < bottom + PASS_MARGIN),
    );
  return candidates.reduce((best, y) =>
    Math.abs(y - wanted) < Math.abs(best - wanted) ? y : best,
  );
}

/** Плавный переход между точками: выходит и входит горизонтально. */
function curve(from: Point, to: Point): Segment {
  const middle = (from.x + to.x) / 2;
  return [from, { x: middle, y: from.y }, { x: middle, y: to.y }, to];
}

/** Прямой отрезок в виде кривой, чтобы путь состоял из одинаковых кусков. */
function line(from: Point, to: Point): Segment {
  const third = (to.x - from.x) / 3;
  return [from, { x: from.x + third, y: from.y }, { x: to.x - third, y: to.y }, to];
}

/** В одной колонке — дуга справа от неё. */
function sameColumnRoute(start: Point, end: Point): Segment[] {
  const bend = COLUMN_GAP * 0.75;
  return [[start, { x: start.x + bend, y: start.y }, { x: end.x + bend, y: end.y }, end]];
}

function route(source: Point, target: Point, shift: number, columns: Column[]): Segment[] {
  const forward = source.x < target.x;
  const start = {
    x: source.x + (forward || source.x === target.x ? NODE_WIDTH : 0),
    y: source.y + NODE_HEIGHT / 2 + shift,
  };
  const end = { x: target.x + (forward ? 0 : NODE_WIDTH), y: target.y + NODE_HEIGHT / 2 + shift };
  if (source.x === target.x) return sameColumnRoute(start, end);

  const [left, right] = forward ? [source.x, target.x] : [target.x, source.x];
  const between = columns.filter(({ x }) => x > left && x < right);
  const ordered = forward ? between : between.toReversed();
  const points = ordered.flatMap((column) => {
    const share = (column.x + NODE_WIDTH / 2 - start.x) / (end.x - start.x);
    const y = findPass(column, start.y + (end.y - start.y) * share);
    const [enter, exit] = forward
      ? [column.x, column.x + NODE_WIDTH]
      : [column.x + NODE_WIDTH, column.x];
    return [
      { x: enter, y },
      { x: exit, y },
    ];
  });
  const all = [start, ...points, end];
  // Чётные куски — между колонками, нечётные — проход мимо узлов колонки.
  return all.slice(1).map((to, index) => (index % 2 ? line : curve)(all[index], to));
}

function pointAt([a, b, c, d]: Segment, t: number): Point {
  const u = 1 - t;
  const mix = (axis: keyof Point) =>
    u ** 3 * a[axis] + 3 * u ** 2 * t * b[axis] + 3 * u * t ** 2 * c[axis] + t ** 3 * d[axis];
  return { x: mix("x"), y: mix("y") };
}

const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

function toLabelBox(center: Point, text: string): Box {
  const width = text.length * LABEL_CHAR_WIDTH + LABEL_PADDING;
  return { x: center.x - width / 2, y: center.y - LABEL_HEIGHT / 2, width, height: LABEL_HEIGHT };
}

const STEPS = Array.from({ length: 17 }, (_, index) => 0.1 + index * 0.05);

/** Первое свободное место на стрелке, от её середины к краям. Нет такого — середина. */
function placeLabel(segments: Segment[], text: string, taken: Box[]): Point {
  const candidates = segments
    .flatMap((segment, index) =>
      STEPS.map((step) => ({
        point: pointAt(segment, step),
        at: (index + step) / segments.length,
      })),
    )
    .sort((a, b) => Math.abs(a.at - 0.5) - Math.abs(b.at - 0.5) || a.at - b.at);
  const free = candidates.find(({ point }) => {
    const box = toLabelBox(point, text);
    return !taken.some((other) => overlaps(box, other));
  });
  return (free ?? candidates[0]).point;
}

function toPath(segments: Segment[]): string {
  const point = ({ x, y }: Point) => `${Math.round(x)},${Math.round(y)}`;
  const curves = segments.map(([, b, c, d]) => `C${point(b)} ${point(c)} ${point(d)}`);
  return `M${point(segments[0][0])} ${curves.join(" ")}`;
}

const toPairKey = ({ source, target }: GraphEdge) => [source, target].sort().join("|");

/** Маршруты и подписи стрелок. Подписи не закрывают узлы и друг друга. */
export function routeEdges(
  nodes: PlacedNode[],
  edges: GraphEdge[],
  getText: (edge: GraphEdge) => string,
): RoutedEdge[] {
  const positions = new Map(nodes.map(({ node, position }) => [node.key, position]));
  const columns = toColumns(nodes);
  const taken: Box[] = nodes.map(({ position }) => ({
    ...position,
    width: NODE_WIDTH,
    height: NODE_HEIGHT,
  }));
  const pairs = Map.groupBy(edges, toPairKey);

  return edges.flatMap((edge) => {
    const source = positions.get(edge.source);
    const target = positions.get(edge.target);
    if (!source || !target) return [];
    const pair = pairs.get(toPairKey(edge)) ?? [edge];
    const shift = (pair.indexOf(edge) - (pair.length - 1) / 2) * LANE_GAP;
    const segments = route(source, target, shift, columns);
    const text = getText(edge);
    const label = placeLabel(segments, text, taken);
    taken.push(toLabelBox(label, text));
    return [{ edge, text, path: toPath(segments), label }];
  });
}
