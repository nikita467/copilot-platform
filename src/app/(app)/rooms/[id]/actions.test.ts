import { beforeEach, describe, expect, it, vi } from "vitest";

import messages from "@/messages/ru.json";
import * as service from "@/modules/rooms/service";

import {
  addAgendaItemAction,
  castVoteAction,
  closeRoomAction,
  recordDecisionAction,
} from "./actions";
import { INITIAL_ROOM_ACTION_STATE, initialDecisionFormState } from "./room-action-state";

const revalidatePath = vi.hoisted(() => vi.fn());
vi.mock("next/cache", () => ({ revalidatePath }));
const ME = { memberId: "me", role: "member" } as const;
vi.mock("@/lib/current-member", () => ({
  getCurrentActor: async () => ME,
  getCurrentMemberId: async () => ME.memberId,
}));
vi.mock("@/modules/rooms/service", () => ({
  addAgendaItem: vi.fn(),
  castVote: vi.fn(),
  closeRoom: vi.fn(),
  recordDecision: vi.fn(),
}));

const ROOM = "a4000000-0000-4000-8000-000000000001";
const ITEM = "a6000000-0000-4000-8000-000000000001";
const TASK = "a1000000-0000-4000-8000-000000000006";
const t = messages.Rooms.room;
const { addAgendaItem, castVote, closeRoom, recordDecision } = vi.mocked(service);

const form = (values: Record<string, string>) => {
  const formData = new FormData();
  for (const [name, value] of Object.entries(values)) formData.append(name, value);
  return formData;
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("closeRoomAction", () => {
  it("закрывает от имени текущего человека и обновляет страницы", async () => {
    closeRoom.mockResolvedValue("closed");
    expect(await closeRoomAction(ROOM)).toEqual({ message: t.close.done, isError: false });
    expect(closeRoom).toHaveBeenCalledWith(ROOM, ME);
    expect(revalidatePath).toHaveBeenCalledWith(`/rooms/${ROOM}`);
    expect(revalidatePath).toHaveBeenCalledWith("/rooms");
  });

  it.each([
    ["forbidden", t.errors.onlyFacilitator],
    ["role_forbidden", messages.Auth.forbidden],
    ["already_closed", t.errors.closed],
    ["not_found", t.errors.notFound],
  ] as const)(
    "отказ сервиса «%s» — понятный текст, страница не обновляется",
    async (result, text) => {
      closeRoom.mockResolvedValue(result);
      expect(await closeRoomAction(ROOM)).toEqual({ message: text, isError: true });
      expect(revalidatePath).not.toHaveBeenCalled();
    },
  );

  it("id не uuid — сервис не вызывается", async () => {
    expect((await closeRoomAction("../tasks")).isError).toBe(true);
    expect(closeRoom).not.toHaveBeenCalled();
  });
});

describe("castVoteAction", () => {
  const vote = (hours: string) =>
    castVoteAction(ROOM, ITEM, INITIAL_ROOM_ACTION_STATE, form({ hours }));

  it("голос со шкалы уходит в сервис числом", async () => {
    castVote.mockResolvedValue("voted");
    expect(await vote("16")).toEqual({ message: "Голос принят: 16 ч", isError: false });
    expect(castVote).toHaveBeenCalledWith(ITEM, 16, ME);
  });

  it("значение не со шкалы — ошибка без вызова сервиса", async () => {
    expect(await vote("3")).toEqual({ message: t.errors.vote, isError: true });
    expect(castVote).not.toHaveBeenCalled();
  });

  it("закрытая комната и чужой человек — отказ", async () => {
    castVote.mockResolvedValue("closed");
    expect(await vote("8")).toEqual({ message: t.errors.closed, isError: true });
    castVote.mockResolvedValue("forbidden");
    expect(await vote("8")).toEqual({ message: t.errors.onlyParticipants, isError: true });
  });

  it("та же оценка — не ошибка", async () => {
    castVote.mockResolvedValue("no_changes");
    expect(await vote("8")).toEqual({ message: t.vote.unchanged, isError: false });
  });

  it("сбой базы — понятный текст без подробностей", async () => {
    castVote.mockRejectedValue(new Error("пароль базы"));
    expect(await vote("8")).toEqual({ message: t.errors.saveError, isError: true });
  });
});

describe("addAgendaItemAction", () => {
  const add = (taskId: string) =>
    addAgendaItemAction(ROOM, INITIAL_ROOM_ACTION_STATE, form({ taskId }));

  it("добавляет задачу", async () => {
    addAgendaItem.mockResolvedValue("added");
    expect(await add(TASK)).toEqual({ message: t.agenda.add.added, isError: false });
    expect(addAgendaItem).toHaveBeenCalledWith(ROOM, TASK, ME);
  });

  it("задача не выбрана", async () => {
    expect(await add("")).toEqual({ message: t.errors.task, isError: true });
    expect(addAgendaItem).not.toHaveBeenCalled();
  });

  it("дубль и задача не из бэклога", async () => {
    addAgendaItem.mockResolvedValue("duplicate");
    expect((await add(TASK)).message).toBe(t.errors.duplicate);
    addAgendaItem.mockResolvedValue("task_not_found");
    expect((await add(TASK)).message).toBe(t.errors.taskNotFound);
  });
});

describe("recordDecisionAction", () => {
  const decide = (values: Record<string, string>) =>
    recordDecisionAction(ROOM, ITEM, initialDecisionFormState(), form(values));

  it("решение с оценкой", async () => {
    recordDecision.mockResolvedValue("decided");
    const state = await decide({ text: "Берём, 10 ч", hours: "10" });
    expect(state.result).toBe("saved");
    expect(recordDecision).toHaveBeenCalledWith(ITEM, { text: "Берём, 10 ч", hours: 10 }, ME);
    expect(revalidatePath).toHaveBeenCalledWith(`/rooms/${ROOM}`);
  });

  it("ошибка в поле: введённое остаётся, сервис не вызван", async () => {
    const state = await decide({ text: "Берём", hours: "10.3" });
    expect(state).toMatchObject({
      result: null,
      values: { text: "Берём", hours: "10.3" },
      fieldErrors: { hours: t.errors.hours },
    });
    expect(recordDecision).not.toHaveBeenCalled();
  });

  it("не ведущий — ошибка формы", async () => {
    recordDecision.mockResolvedValue("forbidden");
    expect(await decide({ text: "Берём", hours: "" })).toMatchObject({
      result: null,
      formError: t.errors.onlyFacilitator,
    });
  });

  it("без изменений — отдельный ответ, страница не обновляется", async () => {
    recordDecision.mockResolvedValue("no_changes");
    expect((await decide({ text: "Берём", hours: "" })).result).toBe("unchanged");
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
