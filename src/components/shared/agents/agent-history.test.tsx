// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";

import messages from "@/messages/ru.json";
import type { AgentHistoryItem } from "@/modules/agents/agent-history";
import { AGENT_HISTORY_FILTERS, type AgentHistoryFilter } from "@/modules/agents/types";

import { AgentHistory } from "./agent-history";
import { AgentHistoryFilterSwitcher } from "./agent-history-filter";

const t = messages.Agents.history;
const createdAt = "2026-12-15T11:30:00.000Z";

const ITEMS: AgentHistoryItem[] = [
  { kind: "status", id: "1", actorName: "Алина", createdAt, status: "paused" },
  {
    kind: "action",
    id: "2",
    actorName: "Никита",
    createdAt,
    action: "updated",
    task: { id: "t5", title: "Тёмная тема" },
    changes: [{ field: "assigneeId", label: "Исполнитель", before: "Алина", after: "Артём" }],
  },
  {
    kind: "action",
    id: "3",
    actorName: "Мария",
    createdAt,
    action: "created",
    task: null,
    changes: [],
  },
];

const hrefs = { all: "/a", actions: "/a?history=actions", status: "/a?history=status" };

const show = (items: AgentHistoryItem[], filter: AgentHistoryFilter = "all") =>
  render(
    <AgentHistory
      items={items}
      filter={filter}
      filterSwitcher={<AgentHistoryFilterSwitcher current={filter} hrefs={hrefs} />}
    />,
  );

afterEach(cleanup);

it("показывает паузы и действия: задача, изменения и кто подтвердил", () => {
  show(ITEMS);
  const [pause, action, deleted] = within(screen.getByRole("region", { name: t.title }))
    .getAllByRole("listitem")
    .filter((item) => item.querySelector("time"));
  expect(pause.textContent).toContain(t.statusChanges.paused);
  expect(within(action).getByRole("link").getAttribute("href")).toBe("/tasks/t5");
  expect(action.textContent).toContain("Исполнитель");
  expect(action.textContent).toContain("Подтвердил(а) Никита");
  expect(deleted.textContent).toContain(t.deletedTask);
  expect(within(deleted).queryByRole("link")).toBeNull();
});

it("выбранный вид помечен aria-current", () => {
  show(ITEMS, "actions");
  const nav = within(screen.getByRole("navigation", { name: t.filterLabel }));
  const current = nav.getAllByRole("link").filter((link) => link.hasAttribute("aria-current"));
  expect(current.map((link) => link.textContent)).toEqual([t.filters.actions]);
});

it.each(AGENT_HISTORY_FILTERS)("пусто (%s) — своя подсказка, переключатель на месте", (filter) => {
  show([], filter);
  expect(screen.getByText(t.empty[filter])).toBeTruthy();
  expect(screen.getByRole("navigation", { name: t.filterLabel })).toBeTruthy();
});
