// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";

import messages from "@/messages/ru.json";

import { AssigneeOptions } from "./assignee-options";

afterEach(cleanup);

const ASSIGNEES = [
  { id: "a1", fullName: "Алина" },
  { id: "a2", fullName: "Артём" },
];

function renderOptions(current: string | null) {
  render(
    <AssigneeOptions
      assignees={ASSIGNEES}
      current={current}
      hrefFor={(id) => (id === null ? "/all" : `/by/${id}`)}
    />,
  );
  const nav = screen.getByRole("navigation", { name: messages.TasksPage.assigneeFilterLabel });
  return within(nav).getAllByRole("link");
}

it("«Все» и имена участников — ссылки со своими адресами", () => {
  const links = renderOptions(null);
  expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
    ["Все", "/all"],
    ["Алина", "/by/a1"],
    ["Артём", "/by/a2"],
  ]);
});

it("текущим помечен только выбранный вариант", () => {
  const currentOf = (links: HTMLElement[]) =>
    links.filter((link) => link.getAttribute("aria-current")).map((link) => link.textContent);
  expect(currentOf(renderOptions(null))).toEqual(["Все"]);
  cleanup();
  expect(currentOf(renderOptions("a2"))).toEqual(["Артём"]);
});
