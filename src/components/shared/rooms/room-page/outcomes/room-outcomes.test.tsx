// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { convertToEntryAction, convertToTaskAction } from "@/app/(app)/rooms/[id]/outcome-actions";
import messages from "@/messages/ru.json";
import { prefillFromCard, prefillFromDecision } from "@/modules/rooms/outcome-prefill";

import { RoomOutcomes } from "./room-outcomes";

vi.mock("@/app/(app)/rooms/[id]/outcome-actions", () => ({
  convertToTaskAction: vi.fn(),
  convertToEntryAction: vi.fn(),
}));
vi.mock("@/app/(app)/tasks/actions", () => ({
  createTaskAction: vi.fn(),
  loadAssigneeOptionsAction: async () => [{ id: "alina", fullName: "Алина" }],
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

const t = messages.Rooms.room.outcomes;

const PREFILL = prefillFromDecision({
  roomTitle: "Планирование релиза 2.0",
  taskTitle: "Новый онбординг",
  decision: { text: "Берём в релиз 2.0", hours: 10 },
});

const props: ComponentProps<typeof RoomOutcomes> = {
  roomId: "room-1",
  source: { kind: "agenda_item", id: "item-1" },
  describedBy: "decision-text",
  outcomes: [],
  canConvert: true,
  prefill: PREFILL,
  hoursHint: "Итоговая оценка в комнате — 10 ч. В оценку задачи она сама не подставляется.",
};

beforeEach(() => {
  vi.resetAllMocks();
});
afterEach(cleanup);

describe("итоги решения или карточки", () => {
  it("участник видит обе кнопки, они связаны с текстом решения", () => {
    render(
      <>
        <p id="decision-text">Берём в релиз 2.0</p>
        <RoomOutcomes {...props} />
      </>,
    );
    const toTask = screen.getByRole("button", { name: t.toTask });
    expect(toTask.getAttribute("aria-describedby")).toBe("decision-text");
    expect(screen.getByRole("button", { name: t.toEntry })).toBeTruthy();
  });

  it("не участник без итогов — блока нет", () => {
    const { container } = render(<RoomOutcomes {...props} canConvert={false} />);
    expect(container.textContent).toBe("");
  });

  it("готовый итог — ссылка вместо кнопки; удалённый — просто текст", () => {
    render(
      <RoomOutcomes
        {...props}
        outcomes={[
          { kind: "task", targetId: "task-9", title: "Берём в релиз", deleted: false },
          { kind: "knowledge_entry", targetId: "entry-9", title: "Решение", deleted: true },
        ]}
      />,
    );
    const link = screen.getByRole("link", { name: "Задача: Берём в релиз" });
    expect(link.getAttribute("href")).toBe("/tasks/task-9");
    expect(screen.getByText("Запись «Решение» удалили")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });
});

describe("задача из решения", () => {
  it("форма заполнена из решения, оценка пустая, подсказка про часы видна", async () => {
    const user = userEvent.setup();
    render(<RoomOutcomes {...props} />);
    await user.click(screen.getByRole("button", { name: t.toTask }));

    const title = await screen.findByRole<HTMLInputElement>("textbox", { name: /Название/ });
    expect(title.value).toBe("Берём в релиз 2.0");
    expect(screen.getByRole<HTMLInputElement>("textbox", { name: /Оценка/ }).value).toBe("");
    expect(screen.getByText(/В оценку задачи она сама не подставляется/)).toBeTruthy();
    expect(convertToTaskAction).not.toHaveBeenCalled();
  });

  it("«Создать задачу» — действие с источником; после сохранения панель закрывается", async () => {
    vi.mocked(convertToTaskAction).mockResolvedValue({
      fieldErrors: {},
      values: {},
      formError: null,
      saved: true,
    });
    const user = userEvent.setup();
    render(<RoomOutcomes {...props} />);
    await user.click(screen.getByRole("button", { name: t.toTask }));
    await user.click(await screen.findByRole("button", { name: t.taskSubmit }));

    await waitFor(() => expect(convertToTaskAction).toHaveBeenCalled());
    const [roomId, kind, sourceId, , formData] = vi.mocked(convertToTaskAction).mock.calls[0];
    expect([roomId, kind, sourceId]).toEqual(["room-1", "agenda_item", "item-1"]);
    expect((formData as FormData).get("title")).toBe("Берём в релиз 2.0");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByRole("status").textContent).toBe(t.taskCreated);
  });
});

describe("запись из решения", () => {
  it("форма записи: тип «Решение», текст с источником", async () => {
    const user = userEvent.setup();
    render(<RoomOutcomes {...props} />);
    await user.click(screen.getByRole("button", { name: t.toEntry }));

    const body = await screen.findByRole<HTMLTextAreaElement>("textbox", { name: /Текст/ });
    expect(body.value).toContain("Источник: комната «Планирование релиза 2.0»");
    expect(screen.getByRole<HTMLSelectElement>("combobox", { name: /Тип/ }).value).toBe("decision");
    expect(convertToEntryAction).not.toHaveBeenCalled();
  });
});

describe("разбор", () => {
  it("из решения: выбран тип «Разбор», «Что сделали» заполнено, проблема пустая", async () => {
    const c = messages.Knowledge.case.fields;
    const user = userEvent.setup();
    render(<RoomOutcomes {...props} />);
    await user.click(screen.getByRole("button", { name: t.toCase }));

    const actions = await screen.findByRole<HTMLTextAreaElement>("textbox", {
      name: new RegExp(c.actions),
    });
    expect(actions.value).toContain("Решили на встрече: Берём в релиз 2.0");
    const problem = screen.getByRole<HTMLTextAreaElement>("textbox", {
      name: new RegExp(c.problem),
    });
    expect(problem.value).toBe("");
    expect(screen.getByRole<HTMLSelectElement>("combobox", { name: /Тип/ }).value).toBe("case");
    expect(convertToEntryAction).not.toHaveBeenCalled();
  });

  it("из удачной карточки кнопки нет, из «Что не получилось» — есть", () => {
    const source = { roomTitle: "Ретро", authorName: "Денис", text: "Текст" };
    const { rerender } = render(
      <RoomOutcomes {...props} prefill={prefillFromCard({ ...source, column: "went_well" })} />,
    );
    expect(screen.queryByRole("button", { name: t.toCase })).toBeNull();
    rerender(
      <RoomOutcomes {...props} prefill={prefillFromCard({ ...source, column: "went_wrong" })} />,
    );
    expect(screen.getByRole("button", { name: t.toCase })).toBeTruthy();
  });

  it("запись из источника уже есть — нет ни «В базу знаний», ни «Сделать разбор»", () => {
    const entry = { kind: "knowledge_entry", targetId: "e1", title: "Разбор", deleted: false };
    render(<RoomOutcomes {...props} outcomes={[{ ...entry, kind: "knowledge_entry" }]} />);
    expect(screen.queryByRole("button", { name: t.toEntry })).toBeNull();
    expect(screen.queryByRole("button", { name: t.toCase })).toBeNull();
    expect(screen.getByRole("button", { name: t.toTask })).toBeTruthy();
  });
});
