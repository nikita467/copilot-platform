// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createRoomAction, loadRoomFormOptionsAction } from "@/app/(app)/rooms/actions";
import { initialRoomFormState } from "@/app/(app)/rooms/form-state";
import messages from "@/messages/ru.json";
import type { RoomListItem } from "@/modules/rooms/types";

import { NewRoomButton } from "./new-room-button";
import { RoomList } from "./room-list";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/app/(app)/rooms/actions", () => ({
  createRoomAction: vi.fn(),
  loadRoomFormOptionsAction: vi.fn(),
}));

const t = messages.Rooms;
const OPTIONS = {
  currentMemberId: "me",
  members: [
    { id: "alina", name: "Алина" },
    { id: "me", name: "Никита" },
    { id: "artem", name: "Артём" },
  ],
};

beforeEach(() => {
  vi.resetAllMocks();
});
afterEach(cleanup);

describe("RoomList", () => {
  const room: RoomListItem = {
    id: "r1",
    type: "planning",
    title: "Планирование релиза 2.0",
    status: "open",
    facilitator: { id: "me", name: "Никита" },
    participants: [
      { id: "me", name: "Никита" },
      { id: "alina", name: "Алина" },
    ],
    createdAt: "2026-12-18T09:00:00.000Z",
  };

  it("карточка: название, тип, статус, ведущий и участники по именам", () => {
    const retro = {
      ...room,
      id: "r2",
      title: "Ретро 23",
      type: "retro",
      status: "closed",
    } as const;
    render(<RoomList rooms={[room, retro]} />);
    const card = (title: string) => {
      const item = screen.getByRole("heading", { name: title }).closest("li");
      if (!item) throw new Error("нет карточки");
      return item;
    };
    const [first, second] = [card(room.title), card(retro.title)];
    expect(screen.getByRole("list", { name: t.list }).contains(first)).toBe(true);
    expect(within(first).getByText(t.types.planning)).toBeTruthy();
    expect(within(first).getByText(t.statuses.open)).toBeTruthy();
    expect(within(first).getByText(/Ведёт Никита/)).toBeTruthy();
    const people = within(first).getByRole("list", { name: t.participants });
    expect(within(people).getByText("Алина")).toBeTruthy();
    expect(within(second).getByText(t.statuses.closed)).toBeTruthy();
    expect(within(second).getByText(t.types.retro)).toBeTruthy();
    // Название — ссылка на страницу комнаты.
    expect(within(first).getByRole("link", { name: room.title }).getAttribute("href")).toBe(
      "/rooms/r1",
    );
  });
});

describe("NewRoomButton", () => {
  const open = async (user: ReturnType<typeof userEvent.setup>) => {
    render(<NewRoomButton />);
    await user.click(screen.getByRole("button", { name: t.newRoom }));
  };
  const checkbox = (name: RegExp | string) =>
    screen.findByRole<HTMLInputElement>("checkbox", { name });

  it("ведущий отмечен и не снимается; выбранные участники уходят на сервер", async () => {
    vi.mocked(loadRoomFormOptionsAction).mockResolvedValue(OPTIONS);
    vi.mocked(createRoomAction).mockResolvedValue({
      ...initialRoomFormState(),
      saved: { id: "r9", title: "Ретро 24" },
    });
    const user = userEvent.setup();
    await open(user);

    const me = await checkbox(/Никита \(вы, ведущий\)/);
    expect(me.checked && me.disabled).toBe(true);
    await user.type(screen.getByRole("textbox", { name: /Название/ }), "Ретро 24");
    await user.selectOptions(screen.getByRole("combobox", { name: /Тип/ }), "retro");
    await user.click(await checkbox("Алина"));
    await user.click(screen.getByRole("button", { name: t.form.submit }));

    const formData = vi.mocked(createRoomAction).mock.calls[0][1];
    expect(formData.getAll("participantIds")).toEqual(["alina"]);
    expect(formData.get("type")).toBe("retro");
    // Панель закрылась, и сразу открывается новая комната.
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(push).toHaveBeenCalledWith("/rooms/r9");
  });

  it("ошибка у участников: фокус на первом флажке, отметки сохранены", async () => {
    vi.mocked(loadRoomFormOptionsAction).mockResolvedValue(OPTIONS);
    vi.mocked(createRoomAction).mockResolvedValue({
      ...initialRoomFormState({ title: "Х", type: "planning", participantIds: ["artem"] }),
      fieldErrors: { participantIds: t.form.errors.participantNotFound },
    });
    const user = userEvent.setup();
    await open(user);
    await user.click(await checkbox("Артём"));
    await user.click(screen.getByRole("button", { name: t.form.submit }));

    expect(await screen.findByText(t.form.errors.participantNotFound)).toBeTruthy();
    expect(document.activeElement).toBe(await checkbox("Алина"));
    expect((await checkbox("Артём")).checked).toBe(true);
    expect(
      screen.getByRole("group", { name: t.form.fields.participants }).getAttribute("aria-invalid"),
    ).toBe("true");
  });

  it("команда не загрузилась: ошибка и «Повторить»", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(loadRoomFormOptionsAction)
      .mockRejectedValueOnce(new Error("нет сети"))
      .mockResolvedValueOnce(OPTIONS);
    const user = userEvent.setup();
    await open(user);

    expect(await screen.findByText(t.form.loadErrorTitle)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: /Повторить/ }));
    expect(await checkbox("Алина")).toBeTruthy();
  });
});
