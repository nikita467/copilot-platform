// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { initialEntryFormState } from "@/app/(app)/knowledge/form-state";
import { createTaskCaseAction } from "@/app/(app)/tasks/[id]/case-actions";
import messages from "@/messages/ru.json";

import { TaskCases } from "./task-cases";

vi.mock("@/app/(app)/tasks/[id]/case-actions", () => ({ createTaskCaseAction: vi.fn() }));

const t = messages.TaskCard.case;
const c = messages.Knowledge.case.fields;
const CASE = { id: "e1", title: "Разбор: подсказки" };
const props = { taskId: "t1", taskTitle: "Обновить подсказки", cases: [], canCreate: true };

beforeEach(() => vi.resetAllMocks());
afterEach(cleanup);

it("нет ни разбора, ни права — нет и блока", () => {
  const { container } = render(<TaskCases {...props} canCreate={false} />);
  expect(container.textContent).toBe("");
});

it("разборы есть — ссылки на все и без кнопки", () => {
  render(<TaskCases {...props} cases={[CASE, { id: "e2", title: "Второй" }]} canCreate={false} />);
  const hrefs = screen.getAllByRole("link").map((link) => link.getAttribute("href"));
  expect(hrefs).toEqual(["/knowledge/e1", "/knowledge/e2"]);
  expect(screen.queryByRole("button")).toBeNull();
});

it("форма заполнена из задачи; после сохранения фокус на ссылке", async () => {
  vi.mocked(createTaskCaseAction).mockResolvedValue({
    ...initialEntryFormState({}),
    savedId: "e1",
  });
  const user = userEvent.setup();
  const { rerender } = render(<TaskCases {...props} />);
  await user.click(screen.getByRole("button", { name: t.create }));

  const form = await screen.findByRole("dialog", { name: t.sheetTitle });
  const field = (name: string) =>
    within(form).getByRole<HTMLTextAreaElement>("textbox", { name: new RegExp(name) });
  expect(field(c.actions).value).toBe("Закрыли задачу «Обновить подсказки».");
  expect(field(c.problem).value).toBe("");
  expect(within(form).getAllByRole("option")).toHaveLength(1);
  await user.type(field(c.problem), "Устарели");
  await user.click(
    within(form).getByRole("button", { name: messages.Knowledge.form.createSubmit }),
  );

  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(vi.mocked(createTaskCaseAction).mock.calls[0][0]).toBe("t1");
  rerender(<TaskCases {...props} cases={[CASE]} canCreate={false} />);
  await waitFor(() =>
    expect(document.activeElement).toBe(screen.getByRole("link", { name: CASE.title })),
  );
  expect(screen.getByRole("status").textContent).toBe(t.created);
});
