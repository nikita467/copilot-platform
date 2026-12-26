import { beforeEach, describe, expect, it, vi } from "vitest";

import messages from "@/messages/ru.json";
import * as service from "@/modules/rooms/retro-service";

import { addRetroCardAction, deleteRetroCardAction, updateRetroCardAction } from "./retro-actions";
import { initialRetroCardFormState } from "./room-action-state";

const revalidatePath = vi.hoisted(() => vi.fn());
vi.mock("next/cache", () => ({ revalidatePath }));
const ME = { memberId: "me", role: "member" } as const;
vi.mock("@/lib/current-member", () => ({
  getCurrentActor: async () => ME,
  getCurrentMemberId: async () => ME.memberId,
}));
vi.mock("@/modules/rooms/retro-service", () => ({
  addRetroCard: vi.fn(),
  updateRetroCard: vi.fn(),
  deleteRetroCard: vi.fn(),
}));

const ROOM = "a4000000-0000-4000-8000-000000000002";
const CARD = "a8000000-0000-4000-8000-000000000001";
const t = messages.Rooms.room.retro;
const e = messages.Rooms.room.errors;
const { addRetroCard, updateRetroCard, deleteRetroCard } = vi.mocked(service);

const form = (values: Record<string, string>) => {
  const formData = new FormData();
  for (const [name, value] of Object.entries(values)) formData.append(name, value);
  return formData;
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("addRetroCardAction", () => {
  const add = (values: Record<string, string>, previous = initialRetroCardFormState()) =>
    addRetroCardAction(ROOM, previous, form(values));

  it("карточка уходит в сервис от имени текущего человека, поле очищается", async () => {
    addRetroCard.mockResolvedValue("added");
    expect(await add({ column: "went_well", text: "  Быстрый релиз " })).toEqual({
      text: "",
      message: t.add.added,
      isError: false,
      version: 1,
    });
    expect(addRetroCard).toHaveBeenCalledWith(
      ROOM,
      { column: "went_well", text: "Быстрый релиз" },
      ME,
    );
    expect(revalidatePath).toHaveBeenCalledWith(`/rooms/${ROOM}`);
  });

  it("отказ по роли: текст об отказе, введённое остаётся", async () => {
    addRetroCard.mockResolvedValue("role_forbidden");
    const state = await add({ column: "went_well", text: "Быстрый релиз" });
    expect(state).toMatchObject({
      text: "Быстрый релиз",
      message: messages.Auth.forbidden,
      isError: true,
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("пустой текст — ошибка, введённое остаётся, сервис не вызывается", async () => {
    const state = await add({ column: "went_well", text: "   " });
    expect(state).toMatchObject({ text: "   ", message: e.cardRequired, isError: true });
    expect(addRetroCard).not.toHaveBeenCalled();
  });

  it("чужая колонка — ошибка без вызова сервиса", async () => {
    expect((await add({ column: "secret", text: "Идея" })).message).toBe(e.column);
    expect(addRetroCard).not.toHaveBeenCalled();
  });

  it.each([
    ["closed", e.closed],
    ["forbidden", e.onlyCardParticipants],
    ["not_found", e.notFound],
    ["not_retro", e.notRetro],
  ] as const)("отказ «%s» — понятный текст, текст в поле остаётся", async (result, message) => {
    addRetroCard.mockResolvedValue(result);
    const state = await add({ column: "try_next", text: "Идея" });
    expect(state).toEqual({ text: "Идея", message, isError: true, version: 0 });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("сбой базы — общий текст ошибки", async () => {
    addRetroCard.mockRejectedValue(new Error("нет связи"));
    expect((await add({ column: "try_next", text: "Идея" })).message).toBe(e.saveError);
  });
});

describe("updateRetroCardAction", () => {
  const update = (text: string) =>
    updateRetroCardAction(ROOM, CARD, initialRetroCardFormState("Было"), form({ text }));

  it("сохраняет новый текст и обновляет страницу", async () => {
    updateRetroCard.mockResolvedValue("updated");
    expect(await update("Стало")).toEqual({
      text: "Стало",
      message: t.edit.saved,
      isError: false,
      version: 1,
    });
    expect(updateRetroCard).toHaveBeenCalledWith(CARD, "Стало", ME);
    expect(revalidatePath).toHaveBeenCalled();
  });

  it("текст не изменился — правка закрывается без обновления страницы", async () => {
    updateRetroCard.mockResolvedValue("no_changes");
    expect(await update("Было")).toMatchObject({ message: t.edit.unchanged, version: 1 });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it.each([
    ["forbidden", e.onlyAuthor],
    ["closed", e.closed],
    ["not_found", e.cardNotFound],
  ] as const)("отказ «%s» — ошибка, правка остаётся открытой", async (result, message) => {
    updateRetroCard.mockResolvedValue(result);
    expect(await update("Стало")).toMatchObject({ message, isError: true, version: 0 });
  });

  it("id карточки не uuid — сервис не вызывается", async () => {
    const state = await updateRetroCardAction(
      ROOM,
      "../x",
      initialRetroCardFormState(),
      form({ text: "Стало" }),
    );
    expect(state.message).toBe(e.cardNotFound);
    expect(updateRetroCard).not.toHaveBeenCalled();
  });
});

describe("deleteRetroCardAction", () => {
  it("удаляет и обновляет страницу", async () => {
    deleteRetroCard.mockResolvedValue("deleted");
    expect(await deleteRetroCardAction(ROOM, CARD)).toEqual({
      message: t.delete.deleted,
      isError: false,
    });
    expect(deleteRetroCard).toHaveBeenCalledWith(CARD, ME);
  });

  it.each([
    ["forbidden", e.onlyAuthorOrFacilitator],
    ["closed", e.closed],
    ["not_found", e.cardNotFound],
  ] as const)("отказ «%s» — понятный текст", async (result, message) => {
    deleteRetroCard.mockResolvedValue(result);
    expect(await deleteRetroCardAction(ROOM, CARD)).toEqual({ message, isError: true });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
