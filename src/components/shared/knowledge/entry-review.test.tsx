// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { reviewEntryAction, unreviewEntryAction } from "@/app/(app)/knowledge/actions";
import messages from "@/messages/ru.json";
import type { KnowledgeEntryCard } from "@/modules/knowledge/types";

import { EntryList } from "./entry-list";
import { EntryReviewSection } from "./entry-review-section";

vi.mock("@/app/(app)/knowledge/actions", () => ({
  reviewEntryAction: vi.fn(),
  unreviewEntryAction: vi.fn(),
}));

const t = messages.Knowledge.review;
const ENTRY: KnowledgeEntryCard = {
  id: "e1",
  title: "Решение",
  type: "decision",
  body: "Текст",
  authorId: "author",
  authorName: "Алина",
  createdAt: "2026-12-15T12:00:00.000Z",
  anomaly: null,
  version: "v1",
  review: null,
  links: [],
};
const REVIEWED: KnowledgeEntryCard = {
  ...ENTRY,
  version: "v2",
  review: {
    reviewerName: "Никита",
    reviewedAt: "2026-12-16T12:00:00.000Z",
    isSelfReview: false,
  },
};
const mark = () => screen.queryByRole("button", { name: t.mark });
const unmark = () => screen.queryByRole("button", { name: t.unmark });

beforeEach(() => {
  vi.resetAllMocks();
});
afterEach(cleanup);

it("кто проверил, видят все; кнопки без права нет", () => {
  const { rerender } = render(<EntryReviewSection entry={ENTRY} reviewerId={null} />);
  expect(screen.getByText(t.notReviewed)).toBeTruthy();
  rerender(<EntryReviewSection entry={REVIEWED} reviewerId={null} />);
  expect(screen.getByText(t.reviewed)).toBeTruthy();
  expect(screen.getByText("Никита")).toBeTruthy();
  expect(screen.queryByRole("button")).toBeNull();
});

it("самопроверка: предупреждает до нажатия и помечает после", () => {
  const { rerender } = render(<EntryReviewSection entry={ENTRY} reviewerId="other" />);
  expect(screen.queryByText(t.selfHint)).toBeNull();

  rerender(<EntryReviewSection entry={ENTRY} reviewerId="author" />);
  const hintId = mark()?.getAttribute("aria-describedby") ?? "";
  expect(document.getElementById(hintId)?.textContent).toBe(t.selfHint);

  const review = { reviewerName: "Алина", reviewedAt: ENTRY.createdAt, isSelfReview: true };
  rerender(<EntryReviewSection entry={{ ...ENTRY, review }} reviewerId="author" />);
  expect(screen.getByText(t.selfReviewed)).toBeTruthy();
  expect(screen.queryByText(t.selfHint)).toBeNull();
});

it("недописанный разбор: вместо кнопки объяснение", () => {
  const { id, title, authorId, authorName, createdAt, anomaly, version, review, links } = ENTRY;
  const base = { id, title, authorId, authorName, createdAt, anomaly, version, review, links };
  const entry = { ...base, type: "case", problem: "Проблема", actions: "Починили" } as const;
  const { rerender } = render(
    <EntryReviewSection entry={{ ...entry, result: null }} reviewerId="other" />,
  );
  expect(mark()).toBeNull();
  expect(screen.getByText(t.incompleteHint)).toBeTruthy();
  rerender(<EntryReviewSection entry={{ ...entry, result: "Итог" }} reviewerId="other" />);
  expect(mark()).toBeTruthy();
});

it("ставит отметку прочитанной версии; фокус остаётся, устаревшее сообщение исчезает", async () => {
  vi.mocked(reviewEntryAction).mockResolvedValue({ message: t.done, isError: false });
  const { rerender } = render(<EntryReviewSection entry={ENTRY} reviewerId="other" />);
  await userEvent.click(mark()!);
  expect(reviewEntryAction).toHaveBeenCalledWith("e1", "v1");
  rerender(<EntryReviewSection entry={REVIEWED} reviewerId="other" />);
  await waitFor(() => expect(screen.getByRole("status").textContent).toBe(t.done));
  expect(document.activeElement).toBe(unmark());

  rerender(<EntryReviewSection entry={{ ...ENTRY, version: "v3" }} reviewerId="other" />);
  expect(screen.getByRole("status").textContent).toBe("");
});

it("снимает отметку; отказ и обрыв сети видны", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(unreviewEntryAction)
    .mockResolvedValueOnce({ message: t.errors.notReviewed, isError: true })
    .mockRejectedValueOnce(new Error("сеть"));
  render(<EntryReviewSection entry={REVIEWED} reviewerId="other" />);
  await userEvent.click(unmark()!);
  expect(unreviewEntryAction).toHaveBeenCalledWith("e1");
  await waitFor(() => expect(screen.getByRole("status").textContent).toBe(t.errors.notReviewed));
  await userEvent.click(unmark()!);
  await waitFor(() => expect(screen.getByRole("status").textContent).toBe(t.errors.save));
});

it("список: отметка только у проверенных", () => {
  render(
    <EntryList
      entries={[ENTRY, { ...REVIEWED, id: "e2" }].map((entry) => ({ ...entry, caseExcerpt: null }))}
    />,
  );
  expect(screen.getAllByText(t.reviewed)).toHaveLength(1);
});
