// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import messages from "@/messages/ru.json";
import { buildKnowledgeGraph, type GraphObject } from "@/modules/knowledge/graph";

import { GraphKindFilter } from "./graph-kind-filter";
import { GraphLinksTable } from "./graph-links-table";
import { GraphView } from "./graph-view";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
// В тесте полотно грузим сразу, без отдельного файла.
vi.mock("next/dynamic", async () => {
  const { GraphCanvas } = await import("./graph-canvas");
  return { default: () => GraphCanvas };
});
vi.mock("@xyflow/react/dist/base.css", () => ({}));

const t = messages.Knowledge;

// React Flow меряет полотно; в jsdom этого нет, даём заглушки.
beforeAll(() => {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  Object.defineProperties(HTMLElement.prototype, {
    clientWidth: { configurable: true, get: () => 1000 },
    clientHeight: { configurable: true, get: () => 600 },
  });
  globalThis.DOMMatrixReadOnly ??= class {
    m22 = 1;
  } as unknown as typeof DOMMatrixReadOnly;
});
afterEach(() => {
  cleanup();
  push.mockReset();
});

const objects: GraphObject[] = [
  {
    kind: "entry",
    id: "e1",
    title: "Решение: упростить оплату",
    entryType: "decision",
    authorName: "Мария",
    createdAt: "2026-12-01T10:00:00.000Z",
    excerpt: "Оставляем один способ оплаты.",
  },
  { kind: "task", id: "t1", title: "Экран оплаты", displayStatus: "overdue", assigneeName: null },
  { kind: "agent", id: "a1", title: "Аналитик", status: "paused", role: "Следит за метриками" },
];
const graph = buildKnowledgeGraph(objects, [
  { id: "l1", type: "affects", sourceEntryId: "e1", target: { kind: "task", id: "t1" } },
  { id: "l2", type: "relates_to", sourceEntryId: "e1", target: { kind: "agent", id: "a1" } },
]);

describe("граф", () => {
  const nodeButton = (name: RegExp) => screen.findByRole("button", { name });

  it("у узла подписаны вид и тип, у кнопок масштаба — назначение", async () => {
    render(<GraphView graph={graph} />);
    expect(await nodeButton(/Запись · Решение\s*Решение: упростить оплату/)).toBeTruthy();
    expect(await nodeButton(/Задача\s*Экран оплаты/)).toBeTruthy();
    expect(await nodeButton(/Агент\s*Аналитик/)).toBeTruthy();
    for (const label of [t.graph.zoom.in, t.graph.zoom.out, t.graph.zoom.fit]) {
      expect(screen.getByRole("button", { name: label })).toBeTruthy();
    }
    const skip = screen.getByRole("link", { name: t.graph.skipToLinks });
    expect(skip.getAttribute("href")).toBe("#knowledge-links");
  });

  it("Enter открывает панель со ссылкой, Esc закрывает и возвращает фокус на узел", async () => {
    const user = userEvent.setup();
    render(<GraphView graph={graph} />);
    const task = await nodeButton(/Экран оплаты/);
    task.focus();
    await user.keyboard("{Enter}");
    const panel = await screen.findByRole("dialog");
    expect(within(panel).getByRole("heading", { name: "Экран оплаты" })).toBeTruthy();
    expect(within(panel).getByText("Просрочено")).toBeTruthy();
    expect(within(panel).getByText(t.graph.panel.noAssignee)).toBeTruthy();
    const open = within(panel).getByRole("link", { name: t.graph.panel.open.task });
    expect(open.getAttribute("href")).toBe("/tasks/t1");

    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(document.activeElement).toBe(task);
  });

  it("клик по записи: автор, начало текста и ссылка на запись", async () => {
    render(<GraphView graph={graph} />);
    // Только click: на нажатие мыши полотно ждёт окно настоящего браузера, в jsdom его нет.
    // Клик мышью целиком проверен руками в Chrome.
    fireEvent.click(await nodeButton(/упростить оплату/));
    const panel = await screen.findByRole("dialog");
    expect(within(panel).getByText("Мария")).toBeTruthy();
    expect(within(panel).getByText("Оставляем один способ оплаты.")).toBeTruthy();
    const open = within(panel).getByRole("link", { name: t.graph.panel.open.entry });
    expect(open.getAttribute("href")).toBe("/knowledge/e1");
  });
});

describe("Связи списком", () => {
  it("каждая стрелка — строка: откуда, тип, куда, со ссылками", () => {
    render(<GraphLinksTable graph={graph} emptyText="" />);
    const rows = within(screen.getByRole("table")).getAllByRole("row").slice(1);
    expect(rows.map((row) => row.textContent)).toEqual([
      "Решение: упростить оплатуЗаписьВлияет наЭкран оплатыЗадача",
      "Решение: упростить оплатуЗаписьСвязано сАналитикАгент",
    ]);
    expect(within(rows[1]).getByRole("link", { name: "Аналитик" }).getAttribute("href")).toBe(
      "/agents/a1",
    );
  });

  it("связей нет — текст подсказки вместо таблицы", () => {
    render(<GraphLinksTable graph={{ nodes: graph.nodes, edges: [] }} emptyText="Пусто" />);
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.getByText("Пусто")).toBeTruthy();
  });
});

describe("фильтр узлов", () => {
  it("кнопки-переключатели: нажатие меняет адрес и состояние сразу", async () => {
    const user = userEvent.setup();
    render(<GraphKindFilter kinds={["entry", "task", "agent"]} />);
    const tasks = screen.getByRole("button", { name: t.links.kindGroups.task });
    expect(tasks.getAttribute("aria-pressed")).toBe("true");
    await user.click(tasks);
    expect(push).toHaveBeenCalledWith("/knowledge?view=graph&kinds=entry,agent", {
      scroll: false,
    });
  });

  it("включить вид обратно — в адресе снова все", async () => {
    const user = userEvent.setup();
    render(<GraphKindFilter kinds={["entry", "agent"]} />);
    const tasks = screen.getByRole("button", { name: t.links.kindGroups.task });
    expect(tasks.getAttribute("aria-pressed")).toBe("false");
    await user.click(tasks);
    expect(push).toHaveBeenCalledWith("/knowledge?view=graph", { scroll: false });
  });
});
