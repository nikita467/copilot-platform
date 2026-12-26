import { beforeEach, expect, it, vi } from "vitest";

import messages from "@/messages/ru.json";
import { changeTaskStatus, createTask } from "@/modules/tasks/service";

import { changeTaskStatusAction } from "./[id]/actions";
import { createTaskAction } from "./actions";
import { INITIAL_CREATE_TASK_STATE } from "./task-form-state";

const revalidatePath = vi.hoisted(() => vi.fn());
const redirect = vi.hoisted(() => vi.fn());
vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("next/navigation", () => ({ redirect, unstable_rethrow: () => {} }));
const VIEWER = { memberId: "denis", role: "viewer" } as const;
vi.mock("@/lib/current-member", () => ({
  getCurrentActor: async () => VIEWER,
  getCurrentUser: async () => VIEWER,
}));
vi.mock("@/modules/tasks/service", () => ({
  createTask: vi.fn(),
  changeTaskStatus: vi.fn(),
  getAssigneeOptions: vi.fn(),
  getTaskDueDate: vi.fn(),
  updateTask: vi.fn(),
}));

const TASK_ID = "b0000000-0000-4000-8000-000000000005";
const FORBIDDEN = { success: false, forbidden: true } as const;

beforeEach(() => vi.clearAllMocks());

it("«Новая задача» от наблюдателя: введённое остаётся, текст об отказе, перехода нет", async () => {
  vi.mocked(createTask).mockResolvedValue(FORBIDDEN);
  const formData = new FormData();
  formData.set("title", "Задача");
  formData.set("status", "todo");

  const state = await createTaskAction(INITIAL_CREATE_TASK_STATE, formData);

  expect(state).toMatchObject({ formError: messages.Auth.forbidden, saved: false });
  expect(state.values.title).toBe("Задача");
  expect(createTask).toHaveBeenCalledWith(expect.anything(), VIEWER);
  expect(redirect).not.toHaveBeenCalled();
});

it("смена статуса от наблюдателя: текст об отказе, страница не обновляется", async () => {
  vi.mocked(changeTaskStatus).mockResolvedValue(FORBIDDEN);
  const formData = new FormData();
  formData.set("status", "done");

  const state = await changeTaskStatusAction(TASK_ID, { message: "", isError: false }, formData);

  expect(state).toEqual({ message: messages.Auth.forbidden, isError: true });
  expect(changeTaskStatus).toHaveBeenCalledWith(TASK_ID, "done", VIEWER);
  expect(revalidatePath).not.toHaveBeenCalled();
});
