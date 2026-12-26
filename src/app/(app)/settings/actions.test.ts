import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";

import messages from "@/messages/ru.json";
import { renameSelf, setOwnTheme } from "@/modules/users/service";

import { renameSelfAction, saveThemeAction } from "./actions";
import { INITIAL_NAME_FORM_STATE } from "./name-form-state";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const ME = vi.hoisted(() => ({ memberId: "me", role: "viewer" }) as const);
vi.mock("@/lib/current-member", () => ({ getCurrentActor: async () => ME }));
vi.mock("@/modules/users/service", () => ({ renameSelf: vi.fn(), setOwnTheme: vi.fn() }));

const t = messages.Settings.profile;

function rename(fields: Record<string, string>) {
  const formData = new FormData();
  for (const [key, value] of Object.entries(fields)) formData.set(key, value);
  return renameSelfAction(INITIAL_NAME_FORM_STATE, formData);
}

beforeEach(() => vi.resetAllMocks());

describe("renameSelfAction", () => {
  it("сохраняет имя того, кто вошёл: чужой id из формы не читает", async () => {
    vi.mocked(renameSelf).mockResolvedValue({ success: true, changed: true });
    const state = await rename({ name: " Саша ", memberId: "other", role: "owner" });
    expect(state).toEqual({ error: null, message: t.saved, isError: false });
    expect(renameSelf).toHaveBeenCalledExactlyOnceWith("Саша", ME);
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it.each<[Record<string, string>, string]>([
    [{}, t.errors.required],
    [{ name: " " }, t.errors.required],
    [{ name: "я".repeat(61) }, "Имя слишком длинное: до 60 символов"],
    [{ name: "42" }, t.errors.invalid],
  ])("неверное имя %j не доходит до сервиса", async (fields, error) => {
    expect(await rename(fields)).toEqual({ error, message: null, isError: true });
    expect(renameSelf).not.toHaveBeenCalled();
  });

  it("занято, нет права, без изменений, сбой — свой текст, страницы не обновляются", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(renameSelf).mockResolvedValueOnce({ success: false, reason: "taken" });
    expect((await rename({ name: "Артём" })).error).toBe(t.errors.taken);
    vi.mocked(renameSelf).mockResolvedValueOnce({ success: false, reason: "forbidden" });
    expect((await rename({ name: "Саша" })).message).toBe(messages.Auth.forbidden);
    vi.mocked(renameSelf).mockResolvedValueOnce({ success: true, changed: false });
    expect(await rename({ name: "Саша" })).toMatchObject({ message: t.unchanged, isError: false });
    vi.mocked(renameSelf).mockRejectedValueOnce(new Error("ECONNREFUSED"));
    expect(await rename({ name: "Саша" })).toMatchObject({ message: t.saveError, isError: true });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe("saveThemeAction", () => {
  it("сохраняет свою тему; неизвестную не пропускает", async () => {
    vi.mocked(setOwnTheme).mockResolvedValue({ success: true });
    expect(await saveThemeAction("light")).toBe(true);
    expect(await saveThemeAction("blue")).toBe(false);
    expect(await saveThemeAction({ theme: "light" })).toBe(false);
    expect(setOwnTheme).toHaveBeenCalledExactlyOnceWith("light", ME);
  });

  it("сбой базы — false, а не исключение", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(setOwnTheme).mockRejectedValue(new Error("ECONNREFUSED"));
    expect(await saveThemeAction("dark")).toBe(false);
  });
});
