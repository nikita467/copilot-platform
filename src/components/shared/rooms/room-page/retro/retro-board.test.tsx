// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  addRetroCardAction,
  deleteRetroCardAction,
  updateRetroCardAction,
} from "@/app/(app)/rooms/[id]/retro-actions";
import messages from "@/messages/ru.json";
import type { RetroCardView, RoomView } from "@/modules/rooms/types";

import { RetroBoard } from "./retro-board";

vi.mock("@/app/(app)/rooms/[id]/retro-actions", () => ({
  addRetroCardAction: vi.fn(),
  updateRetroCardAction: vi.fn(),
  deleteRetroCardAction: vi.fn(),
}));

const t = messages.Rooms.room.retro;

const card = (patch: Partial<RetroCardView>): RetroCardView => ({
  id: "card-1",
  column: "went_well",
  text: "Текст",
  author: { id: "me", name: "Никита" },
  createdAt: "2026-12-18T10:00:00.000Z",
  can: { edit: true, delete: true },
  outcomes: [],
  ...patch,
});

const MINE = card({ id: "mine", text: "Груминг сэкономил час" });
const ALINAS = card({
  id: "alinas",
  text: "Починили оплату",
  author: { id: "alina", name: "Алина" },
  can: { edit: false, delete: true },
});
const DENIS = card({
  id: "denis",
  column: "went_wrong",
  text: "Макеты опоздали",
  author: { id: "denis", name: "Денис" },
  can: { edit: false, delete: false },
});

const ROOM: Pick<RoomView, "id" | "title" | "viewerId" | "retroCards" | "can"> = {
  id: "room-1",
  title: "Ретро спринта 24",
  viewerId: "me",
  retroCards: [MINE, ALINAS, DENIS],
  can: { vote: false, manage: true, addCards: true, convert: true },
};

const column = (name: string) => screen.getByRole("region", { name: new RegExp(name) });

beforeEach(() => {
  vi.resetAllMocks();
});
afterEach(cleanup);

describe("доска ретро", () => {
  it("три колонки с числом карточек; пустая — с подсказкой", () => {
    render(<RetroBoard room={ROOM} />);
    expect(within(column(t.columns.went_well)).getByText("2 карточки")).toBeTruthy();
    expect(within(column(t.columns.went_wrong)).getByText("1 карточка")).toBeTruthy();
    const tryNext = column(t.columns.try_next);
    expect(within(tryNext).getByText("0 карточек")).toBeTruthy();
    expect(within(tryNext).getByText(t.empty)).toBeTruthy();
  });

  it("автор виден; свою карточку можно изменить, чужую — нет", () => {
    render(<RetroBoard room={ROOM} />);
    const wellCards = within(column(t.columns.went_well)).getAllByRole("listitem");
    expect(within(wellCards[0]).getByText(/Автор: Никита \(вы\)/)).toBeTruthy();
    expect(within(wellCards[0]).getByRole("button", { name: t.edit.button })).toBeTruthy();
    expect(within(wellCards[1]).getByText(/Автор: Алина/)).toBeTruthy();
    expect(within(wellCards[1]).queryByRole("button", { name: t.edit.button })).toBeNull();
    expect(within(wellCards[1]).getByRole("button", { name: t.delete.button })).toBeTruthy();

    const [denis] = within(column(t.columns.went_wrong)).getAllByRole("listitem");
    expect(within(denis).queryByRole("button", { name: t.edit.button })).toBeNull();
    expect(within(denis).queryByRole("button", { name: t.delete.button })).toBeNull();
    // Сделать из чужой карточки задачу может любой участник (ADR 0011).
    expect(
      within(denis).getByRole("button", { name: messages.Rooms.room.outcomes.toTask }),
    ).toBeTruthy();
  });

  it("закрытая комната: форм добавления нет", () => {
    render(
      <RetroBoard
        room={{ ...ROOM, can: { vote: false, manage: false, addCards: false, convert: true } }}
      />,
    );
    expect(screen.queryByRole("textbox")).toBeNull();
  });
});

describe("добавление", () => {
  it("с клавиатуры: текст уходит с колонкой, поле очищается", async () => {
    vi.mocked(addRetroCardAction).mockResolvedValue({
      text: "",
      message: t.add.added,
      isError: false,
      version: 1,
    });
    const user = userEvent.setup();
    render(<RetroBoard room={ROOM} />);
    const tryNext = column(t.columns.try_next);

    await user.type(within(tryNext).getByRole("textbox"), "Фиксировать данные в тестах");
    await user.tab();
    await user.keyboard("{Enter}");

    await waitFor(() => expect(addRetroCardAction).toHaveBeenCalled());
    const [roomId, , formData] = vi.mocked(addRetroCardAction).mock.calls[0];
    expect(roomId).toBe("room-1");
    expect([(formData as FormData).get("column"), (formData as FormData).get("text")]).toEqual([
      "try_next",
      "Фиксировать данные в тестах",
    ]);
    expect(await within(tryNext).findByText(t.add.added)).toBeTruthy();
    expect(within(tryNext).getByRole<HTMLTextAreaElement>("textbox").value).toBe("");
  });

  it("ошибка — текст остаётся и поле помечено", async () => {
    vi.mocked(addRetroCardAction).mockResolvedValue({
      text: "Идея",
      message: "Комната закрыта: менять ничего нельзя.",
      isError: true,
      version: 0,
    });
    const user = userEvent.setup();
    render(<RetroBoard room={ROOM} />);
    const tryNext = column(t.columns.try_next);
    const field = within(tryNext).getByRole<HTMLTextAreaElement>("textbox");

    await user.type(field, "Идея");
    await user.click(within(tryNext).getByRole("button", { name: /Добавить/ }));

    expect(await within(tryNext).findByText(/Комната закрыта/)).toBeTruthy();
    expect(field.value).toBe("Идея");
    expect(field.getAttribute("aria-invalid")).toBe("true");
  });
});

describe("правка и удаление", () => {
  it("Escape закрывает правку и возвращает фокус на кнопку", async () => {
    const user = userEvent.setup();
    render(<RetroBoard room={ROOM} />);
    await user.click(screen.getByRole("button", { name: t.edit.button }));

    const field = screen.getByRole<HTMLTextAreaElement>("textbox", { name: t.edit.label });
    expect(document.activeElement).toBe(field);
    expect(field.value).toBe("Груминг сэкономил час");
    await user.keyboard("{Escape}");

    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole("button", { name: t.edit.button })),
    );
    expect(updateRetroCardAction).not.toHaveBeenCalled();
  });

  it("сохранение — форма закрывается, сообщение для скринридера", async () => {
    vi.mocked(updateRetroCardAction).mockResolvedValue({
      text: "Новый текст",
      message: t.edit.saved,
      isError: false,
      version: 1,
    });
    const user = userEvent.setup();
    render(<RetroBoard room={ROOM} />);
    await user.click(screen.getByRole("button", { name: t.edit.button }));
    const field = screen.getByRole("textbox", { name: t.edit.label });
    await user.clear(field);
    await user.type(field, "Новый текст");
    await user.click(screen.getByRole("button", { name: t.edit.submit }));

    expect(await screen.findByText(t.edit.saved)).toBeTruthy();
    expect(screen.queryByRole("textbox", { name: t.edit.label })).toBeNull();
    const [roomId, cardId] = vi.mocked(updateRetroCardAction).mock.calls[0];
    expect([roomId, cardId]).toEqual(["room-1", "mine"]);
  });

  it("удаление спрашивает подтверждение, потом фокус на заголовке колонки", async () => {
    vi.mocked(deleteRetroCardAction).mockResolvedValue({
      message: t.delete.deleted,
      isError: false,
    });
    const user = userEvent.setup();
    render(<RetroBoard room={ROOM} />);
    const [, alinas] = within(column(t.columns.went_well)).getAllByRole("listitem");

    await user.click(within(alinas).getByRole("button", { name: t.delete.button }));
    expect(deleteRetroCardAction).not.toHaveBeenCalled();
    await user.click(await screen.findByRole("button", { name: t.delete.confirm }));

    await waitFor(() => expect(deleteRetroCardAction).toHaveBeenCalledWith("room-1", "alinas"));
    expect(await screen.findByText(t.delete.deleted)).toBeTruthy();
    expect(document.activeElement?.textContent).toContain(t.columns.went_well);
  });

  it("удалить не вышло — текст ошибки, фокус остаётся на кнопке", async () => {
    const error = "Комната закрыта: менять ничего нельзя.";
    vi.mocked(deleteRetroCardAction).mockResolvedValue({ message: error, isError: true });
    const user = userEvent.setup();
    render(<RetroBoard room={ROOM} />);
    const [mine] = within(column(t.columns.went_well)).getAllByRole("listitem");
    const button = within(mine).getByRole("button", { name: t.delete.button });

    await user.click(button);
    await user.click(await screen.findByRole("button", { name: t.delete.confirm }));

    expect(await screen.findByText(error)).toBeTruthy();
    expect(document.activeElement).toBe(button);
  });
});
