import { beforeEach, describe, expect, it, vi } from "vitest";

import messages from "@/messages/ru.json";
import * as service from "@/modules/sprints/service";

import {
  addSprintTasksAction,
  closeSprintAction,
  createSprintAction,
  removeSprintTaskAction,
  updateSprintAction,
} from "./actions";
import { INITIAL_SPRINT_ACTION_STATE as IDLE, initialSprintFormState } from "./form-state";

const revalidatePath = vi.hoisted(() => vi.fn());
vi.mock("next/cache", () => ({ revalidatePath }));
const ME = { memberId: "me", role: "owner" } as const;
vi.mock("@/lib/current-member", () => ({ getCurrentActor: async () => ME }));
vi.mock("@/modules/sprints/service", () => ({
  addSprintTasks: vi.fn(),
  closeSprint: vi.fn(),
  createSprint: vi.fn(),
  removeSprintTask: vi.fn(),
  updateSprint: vi.fn(),
}));

const { addSprintTasks, closeSprint, createSprint, removeSprintTask, updateSprint } =
  vi.mocked(service);
const t = messages.Sprints.sprint;
const form = messages.Sprints.form;
const ID = "a9000000-0000-4000-8000-000000000001";
const TASK = "b0000000-0000-4000-8000-000000000003";
const START = initialSprintFormState();
const VALUES = { title: "Спринт 26", goal: "", startDate: "2027-01-04", endDate: "2027-01-17" };
const INPUT = { ...VALUES, goal: null };

function toFormData(values: Record<string, string | string[]>): FormData {
  const formData = new FormData();
  for (const [name, value] of Object.entries(values)) {
    for (const item of [value].flat()) formData.append(name, item);
  }
  return formData;
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("форма спринта", () => {
  it("создаёт и отдаёт id; лишние поля формы отбрасывает", async () => {
    createSprint.mockResolvedValue({ status: "created", id: ID });
    const state = await createSprintAction(START, toFormData({ ...VALUES, closedAt: "x" }));
    expect(state).toMatchObject({ saved: { id: ID }, values: VALUES });
    expect(createSprint).toHaveBeenCalledWith(INPUT, ME);
    expect(revalidatePath).toHaveBeenCalledWith("/sprints");
  });

  it("неверный ввод до сервиса не доходит, введённое остаётся", async () => {
    const state = await createSprintAction(START, toFormData({ ...VALUES, endDate: "2027-01-01" }));
    expect(state.fieldErrors.endDate).toBe(form.errors.endBeforeStart);
    expect(state.values.title).toBe(VALUES.title);
    expect(createSprint).not.toHaveBeenCalled();
  });

  it("пересечение дат: ошибка называет другой спринт", async () => {
    updateSprint.mockResolvedValue({
      status: "overlap",
      title: "Спринт 25",
      startDate: "2026-12-21",
      endDate: "2027-01-04",
    });
    const state = await updateSprintAction(ID, START, toFormData(VALUES));
    expect(state.fieldErrors.startDate).toContain("«Спринт 25»");
    expect(state.saved).toBeNull();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it.each([
    ["no_changes", form.noChanges],
    ["closed", t.errors.closed],
    ["not_found", t.errors.notFound],
    ["role_forbidden", messages.Auth.forbidden],
  ] as const)("правка: %s", async (status, text) => {
    updateSprint.mockResolvedValue({ status });
    expect((await updateSprintAction(ID, START, toFormData(VALUES))).formError).toBe(text);
  });

  it("правка сохранена; сбой базы — понятный текст; чужой id до сервиса не доходит", async () => {
    updateSprint.mockResolvedValueOnce({ status: "updated" });
    expect((await updateSprintAction(ID, START, toFormData(VALUES))).saved).toEqual({ id: ID });
    updateSprint.mockRejectedValueOnce(new Error("база"));
    const failed = await updateSprintAction(ID, START, toFormData(VALUES));
    expect(failed.formError).toBe(form.saveError);
    const wrong = await updateSprintAction("1", START, toFormData(VALUES));
    expect(wrong.formError).toBe(t.errors.notFound);
    expect(updateSprint).toHaveBeenCalledTimes(2);
  });
});

describe("кнопки", () => {
  it("закрытие: успех и отказы", async () => {
    closeSprint.mockResolvedValueOnce("closed");
    expect(await closeSprintAction(ID)).toEqual({ message: t.close.done, isError: false });
    expect(revalidatePath).toHaveBeenCalledWith(`/sprints/${ID}`);
    closeSprint.mockResolvedValueOnce("already_closed");
    expect(await closeSprintAction(ID)).toEqual({ message: t.errors.closed, isError: true });
    expect(await closeSprintAction("x")).toEqual({ message: t.errors.notFound, isError: true });
  });

  it("добавление: сколько добавили, ничего не отмечено, задача занята", async () => {
    addSprintTasks.mockResolvedValueOnce({ status: "added", count: 2 });
    const data = toFormData({ taskIds: [TASK, ID] });
    expect(await addSprintTasksAction(ID, IDLE, data)).toEqual({
      message: "Добавлены 2 задачи",
      isError: false,
    });
    expect(addSprintTasks).toHaveBeenCalledWith(ID, [TASK, ID], ME);

    const empty = await addSprintTasksAction(ID, IDLE, new FormData());
    expect(empty).toEqual({ message: t.errors.pickTasks, isError: true });
    expect(addSprintTasks).toHaveBeenCalledTimes(1);

    addSprintTasks.mockResolvedValueOnce({ status: "task_planned", title: "Онбординг" });
    const taken = await addSprintTasksAction(ID, IDLE, data);
    expect(taken.isError).toBe(true);
    expect(taken.message).toContain("«Онбординг» уже в спринте");
  });

  it("убрать: успех, отказ по роли, неверный id задачи", async () => {
    removeSprintTask.mockResolvedValueOnce("removed");
    expect(await removeSprintTaskAction(ID, IDLE, TASK)).toEqual({
      message: t.tasks.removed,
      isError: false,
    });
    removeSprintTask.mockResolvedValueOnce("role_forbidden");
    expect((await removeSprintTaskAction(ID, IDLE, TASK)).message).toBe(messages.Auth.forbidden);
    expect((await removeSprintTaskAction(ID, IDLE, "x")).message).toBe(t.errors.taskNotFound);
    expect(removeSprintTask).toHaveBeenCalledTimes(2);
  });
});
