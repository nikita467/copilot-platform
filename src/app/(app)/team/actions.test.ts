import { beforeEach, expect, it, vi } from "vitest";

import messages from "@/messages/ru.json";
import { runWorkloadCheck } from "@/modules/agents/load-planner";

import { runWorkloadCheckAction } from "./actions";
import { parseMemberId } from "./member-id";

const revalidatePath = vi.hoisted(() => vi.fn());
vi.mock("next/cache", () => ({ revalidatePath }));
const ME = vi.hoisted(() => ({ memberId: "me", role: "member" }) as const);
vi.mock("@/lib/current-member", () => ({ getCurrentActor: async () => ME }));
vi.mock("@/modules/agents/load-planner", () => ({ runWorkloadCheck: vi.fn() }));

const t = messages.Agents.workloadCheck;
const check = vi.mocked(runWorkloadCheck);

beforeEach(() => {
  vi.clearAllMocks();
});

it.each(["paused", "no_overload", "already_pending", "no_option"] as const)(
  "%s: объясняет словами, страницу не обновляет",
  async (outcome) => {
    check.mockResolvedValue({ outcome });
    expect(await runWorkloadCheckAction()).toEqual({ message: t[outcome], isError: false });
    expect(revalidatePath).not.toHaveBeenCalled();
  },
);

it("новое предложение сразу появляется на /team", async () => {
  check.mockResolvedValue({ outcome: "created", count: 2 });
  expect((await runWorkloadCheckAction()).message).toContain("Создано 2 предложения");
  expect(check).toHaveBeenCalledWith(ME);
  expect(revalidatePath).toHaveBeenCalledWith("/team");
});

it("роль не подходит — отказ, страница не обновляется", async () => {
  check.mockResolvedValue({ outcome: "forbidden" });
  expect(await runWorkloadCheckAction()).toEqual({
    message: messages.Auth.forbidden,
    isError: true,
  });
  expect(revalidatePath).not.toHaveBeenCalled();
});

it("сбой — понятная ошибка", async () => {
  vi.spyOn(console, "error").mockImplementationOnce(() => {});
  check.mockRejectedValue(new Error("сбой"));
  expect(await runWorkloadCheckAction()).toEqual({ message: t.error, isError: true });
});

it("id участника из адреса: только uuid", () => {
  const id = "a0000000-0000-4000-8000-000000000003";
  expect(parseMemberId(id)).toBe(id);
  expect(parseMemberId("1 or 1=1")).toBeNull();
});
