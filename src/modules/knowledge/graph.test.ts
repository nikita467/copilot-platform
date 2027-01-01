import { describe, expect, it } from "vitest";

import {
  buildKnowledgeGraph,
  filterGraph,
  type GraphLink,
  type GraphObject,
} from "@/modules/knowledge/graph";
import { layoutGraph, NODE_HEIGHT, NODE_WIDTH } from "@/modules/knowledge/graph-layout";
import type { KnowledgeEntryType, LinkTargetKind } from "@/modules/knowledge/types";

const entry = (id: string, entryType: KnowledgeEntryType = "decision"): GraphObject => ({
  kind: "entry",
  id,
  title: `Запись ${id}`,
  entryType,
  authorName: "Мария",
  createdAt: "2026-12-01T10:00:00.000Z",
  excerpt: "Текст",
});
const task = (id: string): GraphObject => ({
  kind: "task",
  id,
  title: `Задача ${id}`,
  displayStatus: "todo",
  assigneeName: null,
});
const agent = (id: string): GraphObject => ({
  kind: "agent",
  id,
  title: `Агент ${id}`,
  status: "active",
  role: "Следит за метриками",
});

let linkNumber = 0;
const link = (
  sourceEntryId: string,
  type: GraphLink["type"],
  id: string,
  kind: LinkTargetKind = "entry",
): GraphLink => ({ id: `l${++linkNumber}`, type, sourceEntryId, target: { kind, id } });

const keys = (nodes: { key: string }[]) => nodes.map(({ key }) => key);
const arrows = (edges: { source: string; type: string; target: string }[]) =>
  edges.map(({ source, type, target }) => `${source} ${type} ${target}`);

describe("buildKnowledgeGraph", () => {
  it("узлы — записи, задачи и агенты, рёбра идут от записи к цели", () => {
    const graph = buildKnowledgeGraph(
      [agent("x"), task("x"), entry("a"), entry("m", "metric")],
      [
        link("a", "affects", "x", "task"),
        link("a", "based_on", "m"),
        link("m", "relates_to", "x", "agent"),
      ],
    );
    expect(keys(graph.nodes)).toEqual(["entry:m", "entry:a", "task:x", "agent:x"]);
    expect(arrows(graph.edges)).toEqual([
      "entry:m relates_to agent:x",
      "entry:a based_on entry:m",
      "entry:a affects task:x",
    ]);
    expect(graph.nodes[0]).toMatchObject({ title: "Запись m", entryType: "metric" });
  });

  it("разборы стоят после исследований и перед решениями", () => {
    const graph = buildKnowledgeGraph(
      [entry("d"), entry("c", "case"), entry("r", "research"), entry("g", "agreement")],
      [],
    );
    expect(keys(graph.nodes)).toEqual(["entry:r", "entry:c", "entry:d", "entry:g"]);
  });

  it("запись без связей в графе есть, задачи и агента без связей нет", () => {
    const graph = buildKnowledgeGraph([entry("a"), task("t"), agent("g")], []);
    expect(keys(graph.nodes)).toEqual(["entry:a"]);
    expect(graph.edges).toEqual([]);
  });

  it("повтор объекта и связи не создаёт дублей, остаётся первая связь", () => {
    const first = link("a", "affects", "t", "task");
    const graph = buildKnowledgeGraph(
      [entry("a"), entry("a"), task("t"), task("t")],
      [first, link("a", "affects", "t", "task")],
    );
    expect(keys(graph.nodes)).toEqual(["entry:a", "task:t"]);
    expect(graph.edges.map(({ id }) => id)).toEqual([first.id]);
  });

  it("та же пара наоборот — дубль, с другим типом — отдельная стрелка", () => {
    const graph = buildKnowledgeGraph(
      [entry("a"), entry("b")],
      [link("a", "affects", "b"), link("b", "affects", "a"), link("b", "based_on", "a")],
    );
    expect(arrows(graph.edges)).toEqual(["entry:a affects entry:b", "entry:b based_on entry:a"]);
  });

  it("пропускает связи с удалёнными объектами и с самой собой", () => {
    const graph = buildKnowledgeGraph(
      [entry("a"), task("t")],
      [
        link("a", "affects", "gone"),
        link("gone", "affects", "t", "task"),
        link("a", "relates_to", "a"),
      ],
    );
    expect(keys(graph.nodes)).toEqual(["entry:a"]);
    expect(graph.edges).toEqual([]);
  });

  it("пустой граф", () => {
    expect(buildKnowledgeGraph([], [])).toEqual({ nodes: [], edges: [] });
    expect(buildKnowledgeGraph([], [link("a", "affects", "b")])).toEqual({ nodes: [], edges: [] });
  });

  it("порядок не зависит от порядка данных", () => {
    const objects = [entry("a"), entry("b"), task("t"), agent("g")];
    const links = [link("a", "affects", "t", "task"), link("b", "relates_to", "g", "agent")];
    expect(buildKnowledgeGraph(objects.toReversed(), links.toReversed())).toEqual(
      buildKnowledgeGraph(objects, links),
    );
  });
});

describe("filterGraph", () => {
  const graph = buildKnowledgeGraph(
    [entry("a"), entry("b", "metric"), task("t"), agent("g")],
    [
      link("a", "based_on", "b"),
      link("a", "affects", "t", "task"),
      link("b", "relates_to", "g", "agent"),
    ],
  );

  it("все виды — граф целиком", () => {
    expect(filterGraph(graph, ["entry", "task", "agent"])).toEqual(graph);
  });

  it("стрелка остаётся, только если видны оба конца", () => {
    const filtered = filterGraph(graph, ["entry", "task"]);
    expect(keys(filtered.nodes)).toEqual(["entry:b", "entry:a", "task:t"]);
    expect(arrows(filtered.edges)).toEqual(["entry:a based_on entry:b", "entry:a affects task:t"]);
  });

  it("без записей стрелок нет, без видов нет ничего", () => {
    const withoutEntries = filterGraph(graph, ["task", "agent"]);
    expect(keys(withoutEntries.nodes)).toEqual(["task:t", "agent:g"]);
    expect(withoutEntries.edges).toEqual([]);
    expect(filterGraph(graph, [])).toEqual({ nodes: [], edges: [] });
  });
});

describe("layoutGraph", () => {
  const graph = buildKnowledgeGraph(
    [entry("a"), entry("b"), entry("m", "metric"), task("t"), task("u")],
    [
      link("a", "based_on", "m"),
      link("a", "relates_to", "m"),
      link("a", "affects", "b"),
      link("a", "affects", "t", "task"),
      link("b", "affects", "t", "task"),
      link("b", "affects", "u", "task"),
      link("m", "affects", "u", "task"),
    ],
  );
  const layout = layoutGraph(graph, () => "Влияет на");

  it("колонки по типам без пустых, узлы не накладываются", () => {
    const columnOf = new Map(layout.nodes.map(({ node, position }) => [node.key, position.x]));
    expect(columnOf.get("entry:m")).toBe(0);
    expect(columnOf.get("entry:a")).toBe(columnOf.get("entry:b"));
    expect(columnOf.get("task:t")).toBe(2 * columnOf.get("entry:a")!);
    for (const [i, { position: a }] of layout.nodes.entries()) {
      for (const { position: b } of layout.nodes.slice(i + 1)) {
        const apart = Math.abs(a.x - b.x) >= NODE_WIDTH || Math.abs(a.y - b.y) >= NODE_HEIGHT;
        expect(apart).toBe(true);
      }
    }
  });

  it("у каждой стрелки свои кривая и место подписи, подпись не закрыта узлом", () => {
    expect(new Set(layout.edges.map(({ path }) => path)).size).toBe(graph.edges.length);
    const places = layout.edges.map(({ label }) => `${label.x}|${label.y}`);
    expect(new Set(places).size).toBe(graph.edges.length);
    for (const { label } of layout.edges) {
      const covered = layout.nodes.some(
        ({ position: { x, y } }) =>
          label.x > x && label.x < x + NODE_WIDTH && label.y > y && label.y < y + NODE_HEIGHT,
      );
      expect(covered).toBe(false);
    }
  });

  it("стрелка в дальнюю колонку обходит узлы, а не проходит под ними", () => {
    // Метрика m слева, задача u справа, между ними колонка решений a и b.
    const far = layout.edges.find(
      ({ edge }) => edge.source === "entry:m" && edge.target === "task:u",
    )!;
    const numbers = far.path.match(/-?\d+(\.\d+)?/g)!.map(Number);
    const points = Array.from({ length: numbers.length / 2 }, (_, i) => ({
      x: numbers[2 * i],
      y: numbers[2 * i + 1],
    }));
    const segments = Array.from({ length: (points.length - 1) / 3 }, (_, i) =>
      points.slice(3 * i, 3 * i + 4),
    );
    const decisions = layout.nodes.filter(
      ({ node }) => node.key === "entry:a" || node.key === "entry:b",
    );
    for (const [a, b, c, d] of segments) {
      for (let step = 0; step <= 1; step += 0.05) {
        const u = 1 - step;
        const mix = (k: "x" | "y") =>
          u ** 3 * a[k] + 3 * u ** 2 * step * b[k] + 3 * u * step ** 2 * c[k] + step ** 3 * d[k];
        const [x, y] = [mix("x"), mix("y")];
        for (const { position } of decisions) {
          const inside =
            x > position.x &&
            x < position.x + NODE_WIDTH &&
            y > position.y &&
            y < position.y + NODE_HEIGHT;
          expect(inside).toBe(false);
        }
      }
    }
  });

  it("повторный расчёт даёт то же самое, пустой граф не ломает раскладку", () => {
    expect(layoutGraph(graph, () => "Влияет на")).toEqual(layout);
    expect(layoutGraph({ nodes: [], edges: [] }, () => "")).toEqual({ nodes: [], edges: [] });
  });
});
