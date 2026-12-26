import { beforeEach, describe, expect, it, vi } from "vitest";

import { initialEntryFormState } from "@/app/(app)/knowledge/form-state";
import { INITIAL_CREATE_TASK_STATE } from "@/app/(app)/tasks/task-form-state";
import messages from "@/messages/ru.json";
import * as service from "@/modules/rooms/outcome-service";

import { convertToEntryAction, convertToTaskAction } from "./outcome-actions";

const revalidatePath = vi.hoisted(() => vi.fn());
vi.mock("next/cache", () => ({ revalidatePath }));
const ME = { memberId: "me", role: "member" } as const;
vi.mock("@/lib/current-member", () => ({
  getCurrentActor: async () => ME,
  getCurrentMemberId: async () => ME.memberId,
}));
vi.mock("@/modules/rooms/outcome-service", () => ({
  convertToTask: vi.fn(),
  convertToKnowledgeEntry: vi.fn(),
}));

const ROOM = "a4000000-0000-4000-8000-000000000002";
const CARD = "a8000000-0000-4000-8000-000000000001";
const NEW_ID = "a9000000-0000-4000-8000-000000000001";
const e = messages.Rooms.room.errors;
const { convertToTask, convertToKnowledgeEntry } = vi.mocked(service);

const form = (values: Record<string, string>) => {
  const formData = new FormData();
  for (const [name, value] of Object.entries(values)) formData.append(name, value);
  return formData;
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("convertToTaskAction", () => {
  const convert = (values: Record<string, string>, kind = "retro_card", id = CARD) =>
    convertToTaskAction(ROOM, kind, id, INITIAL_CREATE_TASK_STATE, form(values));

  it("поля формы проверены и уходят в сервис вместе с источником", async () => {
    convertToTask.mockResolvedValue({ status: "created", id: NEW_ID });
    const state = await convert({ title: " Стабильные тесты ", status: "todo", estimateHours: "" });

    expect(state.saved).toBe(true);
    expect(convertToTask).toHaveBeenCalledWith(
      { roomId: ROOM, kind: "retro_card", id: CARD },
      expect.objectContaining({ title: "Стабильные тесты", status: "todo", estimateHours: null }),
      ME,
    );
    expect(revalidatePath).toHaveBeenCalledWith(`/rooms/${ROOM}`);
    expect(revalidatePath).toHaveBeenCalledWith("/tasks");
  });

  it("отказ по роли — текст у формы, ничего не обновляется", async () => {
    convertToTask.mockResolvedValue({ status: "role_forbidden" });
    const state = await convert({ title: "Стабильные тесты", status: "todo" });
    expect(state).toMatchObject({ formError: messages.Auth.forbidden, saved: false });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("ошибка в поле — у поля, введённое остаётся, сервис не вызывается", async () => {
    const state = await convert({ title: "", status: "todo" });
    expect(state.fieldErrors.title).toBe(messages.TaskForm.errors.titleRequired);
    expect(state.values.status).toBe("todo");
    expect(convertToTask).not.toHaveBeenCalled();
  });

  it.each([
    ["already_converted", e.alreadyConvertedTask],
    ["forbidden", e.onlyParticipantsConvert],
    ["not_found", e.sourceNotFound],
    ["no_decision", e.noDecision],
  ] as const)("отказ «%s» — текст у формы, страница не обновляется", async (status, text) => {
    convertToTask.mockResolvedValue({ status });
    const state = await convert({ title: "Задача", status: "todo" });
    expect(state).toMatchObject({ formError: text, saved: false });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("неизвестный вид источника или не uuid — сервис не вызывается", async () => {
    expect((await convert({ title: "Задача", status: "todo" }, "task")).formError).toBe(
      e.sourceNotFound,
    );
    expect((await convert({ title: "Задача", status: "todo" }, "retro_card", "1")).formError).toBe(
      e.sourceNotFound,
    );
    expect(convertToTask).not.toHaveBeenCalled();
  });
});

describe("convertToEntryAction", () => {
  const convert = (values: Record<string, string>) =>
    convertToEntryAction(ROOM, "agenda_item", CARD, initialEntryFormState({}), form(values));

  it("создаёт запись и отдаёт её id форме", async () => {
    convertToKnowledgeEntry.mockResolvedValue({ status: "created", id: NEW_ID });
    const state = await convert({ title: "Решение", type: "decision", body: "Текст" });
    expect(state.savedId).toBe(NEW_ID);
    expect(convertToKnowledgeEntry).toHaveBeenCalledWith(
      { roomId: ROOM, kind: "agenda_item", id: CARD },
      { title: "Решение", type: "decision", body: "Текст" },
      ME,
    );
    expect(revalidatePath).toHaveBeenCalledWith("/knowledge", "layout");
  });

  it("повторно — понятный отказ, запись не создаётся", async () => {
    convertToKnowledgeEntry.mockResolvedValue({ status: "already_converted" });
    const state = await convert({ title: "Решение", type: "decision", body: "Текст" });
    expect(state).toMatchObject({ formError: e.alreadyConvertedEntry, savedId: null });
  });

  it("сбой базы — общий текст ошибки", async () => {
    convertToKnowledgeEntry.mockRejectedValue(new Error("нет связи"));
    const state = await convert({ title: "Решение", type: "decision", body: "Текст" });
    expect(state.formError).toBe(messages.Knowledge.form.saveError);
  });
});
