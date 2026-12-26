import type { GraphNode } from "@/modules/knowledge/graph";

// Размеры раскладки графа. Отдельно, чтобы ими пользовались и раскладка, и маршруты стрелок.

export const NODE_WIDTH = 208;
export const NODE_HEIGHT = 88;
export const COLUMN_GAP = 152;
/** Промежуток между узлами: через него проходят стрелки в дальние колонки. */
export const ROW_GAP = 40;

export type Point = { x: number; y: number };
export type PlacedNode = { node: GraphNode; position: Point };
