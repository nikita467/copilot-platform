import { beforeEach, describe, expect, it, vi } from "vitest";

import messages from "@/messages/ru.json";
import * as service from "@/modules/rooms/service";

import { createRoomAction, loadRoomFormOptionsAction } from "./actions";
import { initialRoomFormState, readRoomForm } from "./form-state";

const revalidatePath = vi.hoisted(() => vi.fn());
vi.mock("next/cache", () => ({ revalidatePath }));
const ME = { memberId: "me", role: "member" } as const;
vi.mock("@/lib/current-member", () => ({
  getCurrentActor: async () => ME,
  getCurrentMemberId: async () => ME.memberId,
}));
vi.mock("@/modules/rooms/service", () => ({
  createRoom: vi.fn(),
  getParticipantOptions: vi.fn(),
}));

const ROOM_ID = "a4000000-0000-4000-8000-000000000009";
const ALINA = "a0000000-0000-4000-8000-000000000002";
const ARTEM = "a0000000-0000-4000-8000-000000000003";
const t = messages.Rooms.form;
const START = initialRoomFormState();
const { createRoom, getParticipantOptions } = vi.mocked(service);

function toFormData(values: Record<string, string | string[]>): FormData {
  const formData = new FormData();
  for (const [name, value] of Object.entries(values)) {
    for (const item of [value].flat()) formData.append(name, item);
  }
  return formData;
}

const VALUES = { title: "Планирование 25", type: "planning", participantIds: [ALINA, ARTEM] };

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("readRoomForm", () => {
  it("берёт всех отмеченных участников и отбрасывает лишние поля", () => {
    const values = readRoomForm(toFormData({ ...VALUES, facilitatorId: ARTEM }));
    expect(values).toEqual(VALUES);
  });
});

describe("createRoomAction", () => {
  it("создаёт комнату от имени текущего человека и обновляет список", async () => {
    createRoom.mockResolvedValue({ status: "created", id: ROOM_ID });
    const state = await createRoomAction(START, toFormData(VALUES));
    expect(state).toMatchObject({ saved: { id: ROOM_ID, title: "Планирование 25" } });
    expect(createRoom).toHaveBeenCalledWith(VALUES, ME);
    expect(revalidatePath).toHaveBeenCalledWith("/rooms");
  });

  it("отказ по роли: текст у формы, введённое остаётся, список не обновляется", async () => {
    createRoom.mockResolvedValue({ status: "role_forbidden" });
    const state = await createRoomAction(START, toFormData(VALUES));
    expect(state).toMatchObject({
      formError: messages.Auth.forbidden,
      saved: null,
      values: VALUES,
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("ошибки в полях: введённое возвращается, сервис не вызван", async () => {
    const state = await createRoomAction(START, toFormData({ ...VALUES, title: " " }));
    expect(state.fieldErrors.title).toBe(t.errors.titleRequired);
    expect(state.values.participantIds).toEqual([ALINA, ARTEM]);
    expect(createRoom).not.toHaveBeenCalled();
  });

  it("участника уже нет в команде — ошибка у списка участников", async () => {
    createRoom.mockResolvedValue({ status: "participant_not_found" });
    const state = await createRoomAction(START, toFormData(VALUES));
    expect(state).toMatchObject({
      saved: null,
      fieldErrors: { participantIds: t.errors.participantNotFound },
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("сбой базы: понятный текст без подробностей", async () => {
    createRoom.mockRejectedValue(new Error("пароль базы"));
    expect(await createRoomAction(START, toFormData(VALUES))).toMatchObject({
      saved: null,
      formError: t.saveError,
      values: VALUES,
    });
  });
});

describe("loadRoomFormOptionsAction", () => {
  it("команда и текущий человек", async () => {
    getParticipantOptions.mockResolvedValue([{ id: ALINA, name: "Алина" }]);
    expect(await loadRoomFormOptionsAction()).toEqual({
      members: [{ id: ALINA, name: "Алина" }],
      currentMemberId: "me",
    });
  });
});
