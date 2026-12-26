import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";

import messages from "@/messages/ru.json";
import { runMetricsCheck } from "@/modules/agents/metrics-analyst";
import { setAgentStatus } from "@/modules/agents/service";

import { runMetricsCheckAction, setAgentStatusAction } from "./actions";
import { INITIAL_AGENT_STATUS_STATE } from "./agent-status-state";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const ME = vi.hoisted(() => ({ memberId: "me", role: "member" }) as const);
vi.mock("@/lib/current-member", () => ({ getCurrentActor: async () => ME }));
vi.mock("@/modules/agents/metrics-analyst", () => ({
  runMetricsCheck: vi.fn(),
  describeDrop: () => "Конверсия упала",
}));
vi.mock("@/modules/agents/service", () => ({ setAgentStatus: vi.fn() }));

const t = messages.Agents;
const ID = "f0000000-0000-4000-8000-000000000001";

function submit(id: string, status: string) {
  const formData = new FormData();
  formData.set("status", status);
  return setAgentStatusAction(id, INITIAL_AGENT_STATUS_STATE, formData);
}

beforeEach(() => vi.resetAllMocks());

describe("setAgentStatusAction", () => {
  it("зовёт сервис, обновляет страницы и отвечает текстом", async () => {
    vi.mocked(setAgentStatus).mockResolvedValue({ success: true });
    expect(await submit(ID, "paused")).toEqual({ message: t.statusSaved.paused, isError: false });
    expect(setAgentStatus).toHaveBeenCalledExactlyOnceWith(ID, "paused", ME);
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("неверный id или статус не доходит до сервиса", async () => {
    expect(await submit("1", "paused")).toEqual({ message: t.notFoundTitle, isError: true });
    expect(await submit(ID, "deleted")).toEqual({ message: t.saveError, isError: true });
    expect(setAgentStatus).not.toHaveBeenCalled();
  });

  it("агента нет и сбой — понятный текст", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(setAgentStatus).mockResolvedValueOnce({ success: false, notFound: true });
    expect(await submit(ID, "paused")).toEqual({ message: t.notFoundTitle, isError: true });
    vi.mocked(setAgentStatus).mockRejectedValueOnce(new Error("ECONNREFUSED"));
    expect(await submit(ID, "paused")).toEqual({ message: t.saveError, isError: true });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

it("роль не подходит — отказ, страницы не обновляются", async () => {
  const denied = { message: messages.Auth.forbidden, isError: true };
  vi.mocked(setAgentStatus).mockResolvedValue({ success: false, forbidden: true });
  expect(await submit(ID, "paused")).toEqual(denied);
  vi.mocked(runMetricsCheck).mockResolvedValue({ outcome: "forbidden" });
  expect(await runMetricsCheckAction()).toEqual(denied);
  expect(revalidatePath).not.toHaveBeenCalled();
});

describe("runMetricsCheckAction", () => {
  const drop = { from: 62, to: 51, points: 11, weekStart: "2026-12-07" };

  it("новое падение — обновляет страницы, повторное — нет", async () => {
    vi.mocked(runMetricsCheck).mockResolvedValueOnce({ outcome: "drop", isNew: false, drop });
    expect((await runMetricsCheckAction()).message).toContain("уже сообщали");
    expect(revalidatePath).not.toHaveBeenCalled();

    vi.mocked(runMetricsCheck).mockResolvedValueOnce({ outcome: "drop", isNew: true, drop });
    const state = await runMetricsCheckAction();
    expect(state).toEqual({ message: "Конверсия упала. Уведомление создано.", isError: false });
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("пауза, нет падения и сбой — свой текст", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(runMetricsCheck).mockResolvedValueOnce({ outcome: "paused" });
    expect((await runMetricsCheckAction()).message).toBe(t.metricsCheck.paused);
    vi.mocked(runMetricsCheck).mockResolvedValueOnce({ outcome: "no_drop" });
    expect((await runMetricsCheckAction()).message).toBe(t.metricsCheck.noDrop);
    vi.mocked(runMetricsCheck).mockRejectedValueOnce(new Error("ECONNREFUSED"));
    expect(await runMetricsCheckAction()).toEqual({ message: t.metricsCheck.error, isError: true });
  });
});
