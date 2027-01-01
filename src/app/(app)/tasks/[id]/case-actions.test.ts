import { beforeEach, expect, it, vi } from "vitest";

import { initialEntryFormState } from "@/app/(app)/knowledge/form-state";
import messages from "@/messages/ru.json";
import { createTaskCase } from "@/modules/knowledge/task-case-service";

import { createTaskCaseAction } from "./case-actions";

const revalidatePath = vi.hoisted(() => vi.fn());
vi.mock("next/cache", () => ({ revalidatePath }));
const ME = { memberId: "me", role: "member" } as const;
vi.mock("@/lib/current-member", () => ({ getCurrentActor: async () => ME }));
vi.mock("@/modules/knowledge/task-case-service", () => ({ createTaskCase: vi.fn() }));

const TASK = "b0000000-0000-4000-8000-000000000010";
const NEW_ID = "a2000000-0000-4000-8000-000000000099";
const VALUES = { title: "Разбор", type: "case", problem: "Проблема", actions: "", result: "" };
const e = messages.TaskCard.case.errors;

function submit(values: Record<string, string>, taskId = TASK) {
  const formData = new FormData();
  for (const [name, value] of Object.entries(values)) formData.set(name, value);
  return createTaskCaseAction(taskId, initialEntryFormState({}), formData);
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

it("поля проверены и уходят в сервис; обновляются задача и база знаний", async () => {
  vi.mocked(createTaskCase).mockResolvedValue({ status: "created", id: NEW_ID });
  expect(await submit(VALUES)).toMatchObject({ savedId: NEW_ID, formError: null });
  expect(createTaskCase).toHaveBeenCalledWith(TASK, { ...VALUES, actions: null, result: null }, ME);
  expect(revalidatePath).toHaveBeenCalledWith(`/tasks/${TASK}`);
  expect(revalidatePath).toHaveBeenCalledWith("/knowledge", "layout");
});

it.each([
  ["exists", e.exists],
  ["not_done", e.notDone],
  ["not_found", e.notFound],
  ["forbidden", messages.Auth.forbidden],
] as const)("отказ «%s» — текст у формы, введённое остаётся", async (status, text) => {
  vi.mocked(createTaskCase).mockResolvedValue({ status });
  expect(await submit(VALUES)).toMatchObject({ formError: text, savedId: null, values: VALUES });
  expect(revalidatePath).not.toHaveBeenCalled();
});

it("неверный вход до сервиса не доходит", async () => {
  expect((await submit(VALUES, "1")).formError).toBe(e.notFound);
  expect((await submit({ ...VALUES, problem: " " })).fieldErrors.problem).toBe(
    messages.Knowledge.form.errors.problemRequired,
  );
  const decision = { title: "Решение", type: "decision", body: "Текст" };
  expect((await submit(decision)).fieldErrors.type).toBe(messages.Knowledge.form.errors.type);
  expect(createTaskCase).not.toHaveBeenCalled();
});

it("сбой базы — общий текст ошибки", async () => {
  vi.mocked(createTaskCase).mockRejectedValue(new Error("нет связи"));
  expect((await submit(VALUES)).formError).toBe(messages.Knowledge.form.saveError);
});
