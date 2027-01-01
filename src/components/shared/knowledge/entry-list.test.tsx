// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";

import messages from "@/messages/ru.json";
import type { KnowledgeEntryListItem } from "@/modules/knowledge/types";

import { EntryList } from "./entry-list";

const t = messages.Knowledge.case;
const CASE: KnowledgeEntryListItem = {
  id: "e1",
  title: "Разбор: оплата",
  type: "case",
  authorName: "Алина",
  createdAt: "2026-12-15T12:00:00.000Z",
  review: null,
  caseExcerpt: { problem: "Оплата <b>падала</b>", actions: "Починили", result: null },
};
const DECISION: KnowledgeEntryListItem = {
  ...CASE,
  id: "e2",
  title: "Решение",
  type: "decision",
  caseExcerpt: null,
};

afterEach(cleanup);

it("у разбора три подписанных поля по порядку, пустое названо словами", () => {
  render(<EntryList entries={[CASE]} />);
  expect(screen.getAllByRole("term").map((term) => term.textContent)).toEqual([
    "Проблема:",
    "Что сделали:",
    "Результат:",
  ]);
  // Разметка из текста остаётся текстом.
  expect(screen.getAllByRole("definition").map((value) => value.textContent)).toEqual([
    "Оплата <b>падала</b>",
    "Починили",
    t.empty,
  ]);
});

it("у остальных записей выдержки нет; ссылка у каждой одна — название", () => {
  render(<EntryList entries={[CASE, DECISION]} />);
  const [first, second] = screen.getAllByRole("listitem");
  expect(within(second).queryByRole("term")).toBeNull();
  for (const row of [first, second]) expect(within(row).getAllByRole("link")).toHaveLength(1);
  expect(within(first).getByRole("link").textContent).toBe(CASE.title);
});
