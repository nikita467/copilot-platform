import { revalidatePath } from "next/cache";
import { beforeEach, expect, it, vi } from "vitest";

import messages from "@/messages/ru.json";
import { updateMember } from "@/modules/team/members-service";

import { updateMemberAction } from "./actions";
import { INITIAL_MEMBER_FORM_STATE } from "./member-form-state";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const ME = vi.hoisted(() => ({ memberId: "me", role: "owner" }) as const);
vi.mock("@/lib/current-member", () => ({ getCurrentActor: async () => ME }));
vi.mock("@/modules/team/members-service", () => ({ updateMember: vi.fn() }));

const t = messages.Settings.team;
const ID = "a0000000-0000-4000-8000-000000000003";
const update = vi.mocked(updateMember);

function submit(fields: Record<string, string>, id = ID) {
  const formData = new FormData();
  for (const [key, value] of Object.entries(fields)) formData.set(key, value);
  return updateMemberAction(id, INITIAL_MEMBER_FORM_STATE, formData);
}

beforeEach(() => vi.resetAllMocks());

it("передаёт сервису только присланные поля и обновляет страницы", async () => {
  update.mockResolvedValue({ success: true, changed: true });
  expect(await submit({ weeklyCapacityHours: " 20 ", lishnee: "1" })).toEqual({
    hoursError: null,
    message: t.saved,
    isError: false,
  });
  expect(update).toHaveBeenCalledExactlyOnceWith(ID, { weeklyCapacityHours: 20 }, ME);
  expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
});

it.each(["", "81", "-1", "7.5", "1e1", "сорок"])("часы «%s» — ошибка у поля", async (hours) => {
  const state = await submit({ weeklyCapacityHours: hours });
  expect(state).toEqual({
    hoursError: "Введите целое число от 0 до 80",
    message: null,
    isError: true,
  });
  expect(update).not.toHaveBeenCalled();
});

it("неверный id и неизвестная роль не доходят до сервиса", async () => {
  expect((await submit({}, "1")).message).toBe(t.errors.notFound);
  expect((await submit({ appRole: "admin" })).message).toBe(t.saveError);
  expect(update).not.toHaveBeenCalled();
});

it("отказы и сбой — свой текст, страницы не обновляются", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const cases = [
    ["forbidden", messages.Auth.forbidden],
    ["notFound", t.errors.notFound],
    ["ownRole", t.errors.ownRole],
    ["noLogin", t.errors.noLogin],
  ] as const;
  for (const [reason, message] of cases) {
    update.mockResolvedValueOnce({ success: false, reason });
    expect(await submit({ appRole: "viewer" })).toMatchObject({ message, isError: true });
  }
  update.mockResolvedValueOnce({ success: true, changed: false });
  expect(await submit({})).toMatchObject({ message: t.unchanged, isError: false });
  update.mockRejectedValueOnce(new Error("ECONNREFUSED"));
  expect(await submit({ appRole: "viewer" })).toMatchObject({ message: t.saveError });
  expect(revalidatePath).not.toHaveBeenCalled();
});
