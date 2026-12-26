// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  castVoteAction,
  closeRoomAction,
  recordDecisionAction,
} from "@/app/(app)/rooms/[id]/actions";
import { initialDecisionFormState } from "@/app/(app)/rooms/[id]/room-action-state";
import { formatTime } from "@/lib/format";
import messages from "@/messages/ru.json";
import type { AgendaItemView, RoomView } from "@/modules/rooms/types";

import { AgendaSection } from "./agenda-section";
import { CloseRoomButton } from "./close-room-button";
import { RefreshButton } from "./refresh-button";
import { ROOM_HEADING_ID } from "./room-header";
import { VoteForm } from "./vote-form";

const refresh = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("@/app/(app)/rooms/[id]/actions", () => ({
  addAgendaItemAction: vi.fn(),
  castVoteAction: vi.fn(),
  closeRoomAction: vi.fn(),
  recordDecisionAction: vi.fn(),
}));

const t = messages.Rooms.room;

const ITEM: AgendaItemView = {
  id: "item-1",
  taskId: "task-1",
  taskTitle: "Тёмная тема",
  hasEstimate: true,
  hasRice: false,
  votes: { voterIds: ["alina"], myVote: null, summary: null, revealed: [] },
  decision: null,
  outcomes: [],
};

const ROOM: RoomView = {
  id: "room-1",
  type: "planning",
  title: "Планирование релиза 2.0",
  status: "open",
  facilitator: { id: "me", name: "Никита" },
  participants: [
    { id: "me", name: "Никита" },
    { id: "alina", name: "Алина" },
  ],
  createdAt: "2026-12-18T09:00:00.000Z",
  viewerId: "me",
  closedAt: null,
  agenda: [ITEM],
  retroCards: [],
  can: { vote: true, manage: true, addCards: false, convert: true },
};

beforeEach(() => {
  vi.resetAllMocks();
});
afterEach(cleanup);

describe("голосование", () => {
  it("с клавиатуры: Tab в группу, стрелки выбирают, Enter отправляет", async () => {
    vi.mocked(castVoteAction).mockResolvedValue({ message: "Голос принят: 2 ч", isError: false });
    const user = userEvent.setup();
    render(<VoteForm roomId="room-1" itemId="item-1" taskTitle="Тёмная тема" myVote={1} />);

    const group = screen.getByRole("group", { name: /Ваша оценка: Тёмная тема/ });
    await user.tab();
    expect(document.activeElement).toBe(within(group).getByRole("radio", { name: "1 ч" }));
    await user.keyboard("{ArrowRight}");
    expect(within(group).getByRole<HTMLInputElement>("radio", { name: "2 ч" }).checked).toBe(true);
    await user.keyboard("{Enter}");

    await waitFor(() => expect(castVoteAction).toHaveBeenCalled());
    const [roomId, itemId, , formData] = vi.mocked(castVoteAction).mock.calls[0];
    expect([roomId, itemId, (formData as FormData).get("hours")]).toEqual([
      "room-1",
      "item-1",
      "2",
    ]);
    expect((await screen.findByRole("status")).textContent).toBe("Голос принят: 2 ч");
  });

  it("итог скрыт, пока не проголосовал; виден, кто голосовал", () => {
    render(<AgendaSection room={ROOM} backlog={[]} />);
    expect(screen.getByText("Проголосовали 1 из 2: Алина")).toBeTruthy();
    expect(screen.getByText(t.result.hiddenUntilVote)).toBeTruthy();
  });

  it("итог — в живой области: среднее и разброс", () => {
    const voted: AgendaItemView = {
      ...ITEM,
      votes: {
        voterIds: ["alina", "me"],
        myVote: 16,
        summary: { count: 2, average: 20, min: 16, max: 24, spread: 8 },
        revealed: [
          { memberId: "alina", hours: 24 },
          { memberId: "me", hours: 16 },
        ],
      },
    };
    render(<AgendaSection room={{ ...ROOM, agenda: [voted] }} backlog={[]} />);

    const result = screen
      .getAllByRole("status")
      .find((node) => node.textContent?.includes(t.result.average));
    expect(result?.textContent).toContain("20 ч");
    expect(result?.textContent).toContain("от 16 ч до 24 ч");
    const byMember = screen.getByRole("list", { name: t.result.byMember });
    expect(within(byMember).getByText("Алина: 24 ч")).toBeTruthy();
  });

  it("не участник: шкалы нет, итог откроется после закрытия", () => {
    const viewer = {
      ...ROOM,
      viewerId: "maria",
      can: { vote: false, manage: false, addCards: false, convert: false },
    };
    render(<AgendaSection room={viewer} backlog={[]} />);
    expect(screen.queryByRole("radio")).toBeNull();
    expect(screen.getByText(t.result.hiddenUntilClose)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Зафиксировать решение/ })).toBeNull();
  });
});

describe("повестка", () => {
  it("пустая: подсказка ведущему и участнику разная", () => {
    render(<AgendaSection room={{ ...ROOM, agenda: [] }} backlog={[]} />);
    expect(screen.getByText(t.agenda.emptyManage)).toBeTruthy();
    expect(screen.getByText(t.agenda.add.empty)).toBeTruthy();
    cleanup();

    const guest = {
      ...ROOM,
      agenda: [],
      can: { vote: true, manage: false, addCards: false, convert: true },
    };
    render(<AgendaSection room={guest} backlog={[]} />);
    expect(screen.getByText(t.agenda.emptyView)).toBeTruthy();
  });

  it("груминг показывает готовность задачи", () => {
    render(<AgendaSection room={{ ...ROOM, type: "grooming" }} backlog={[]} />);
    const readiness = screen.getByRole("list", { name: t.agenda.readiness.label });
    expect(within(readiness).getByText(t.agenda.readiness.estimate)).toBeTruthy();
    expect(within(readiness).getByText(t.agenda.readiness.noRice)).toBeTruthy();
  });
});

describe("решение", () => {
  it("ошибка — фокус в поле; сохранено — форма закрылась, фокус на кнопке", async () => {
    vi.mocked(recordDecisionAction)
      .mockResolvedValueOnce({
        ...initialDecisionFormState({ text: "", hours: "" }),
        fieldErrors: { text: t.errors.decisionRequired },
      })
      .mockResolvedValueOnce({ ...initialDecisionFormState(), result: "saved" });
    const user = userEvent.setup();
    render(<AgendaSection room={ROOM} backlog={[]} />);

    const toggle = screen.getByRole("button", { name: /Зафиксировать решение/ });
    await user.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    await user.click(screen.getByRole("button", { name: t.decision.submit }));
    const text = await screen.findByRole("textbox", { name: /Решение/ });
    await waitFor(() => expect(document.activeElement).toBe(text));
    expect(screen.getByText(t.errors.decisionRequired)).toBeTruthy();

    await user.type(text, "Переносим в 2.1");
    await user.click(screen.getByRole("button", { name: t.decision.submit }));
    await waitFor(() => expect(screen.queryByRole("textbox")).toBeNull());
    expect(document.activeElement).toBe(toggle);
    expect(screen.getByText(t.decision.saved)).toBeTruthy();
  });
});

describe("закрытие комнаты", () => {
  function renderWithHeading() {
    render(
      <>
        <h2 id={ROOM_HEADING_ID} tabIndex={-1}>
          Комната
        </h2>
        <CloseRoomButton roomId="room-1" closed={false} />
      </>,
    );
  }

  it("сначала подтверждение; «Отмена» ничего не меняет", async () => {
    const user = userEvent.setup();
    renderWithHeading();
    await user.click(screen.getByRole("button", { name: t.close.button }));
    const dialog = await screen.findByRole("dialog", { name: t.close.title });
    await user.click(within(dialog).getByRole("button", { name: t.close.cancel }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(closeRoomAction).not.toHaveBeenCalled();
  });

  it("подтвердил — комната закрывается, фокус на заголовке", async () => {
    vi.mocked(closeRoomAction).mockResolvedValue({ message: t.close.done, isError: false });
    const user = userEvent.setup();
    renderWithHeading();
    await user.click(screen.getByRole("button", { name: t.close.button }));
    const dialog = await screen.findByRole("dialog", { name: t.close.title });
    await user.click(within(dialog).getByRole("button", { name: t.close.confirm }));

    expect(vi.mocked(closeRoomAction).mock.calls[0][0]).toBe("room-1");
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe(t.close.done));
    expect(document.activeElement?.id).toBe(ROOM_HEADING_ID);
  });
});

describe("«Обновить»", () => {
  it("перезагружает данные и сообщает время данных", async () => {
    const loadedAt = "2026-12-18T11:32:00.000Z";
    const user = userEvent.setup();
    render(<RefreshButton loadedAt={loadedAt} />);
    expect(screen.getByRole("status").textContent).toBe("");

    await user.click(screen.getByRole("button", { name: t.refresh }));
    expect(refresh).toHaveBeenCalledOnce();
    expect(screen.getByRole("status").textContent).toBe(
      `Обновлено в ${formatTime(new Date(loadedAt))}`,
    );
  });
});
