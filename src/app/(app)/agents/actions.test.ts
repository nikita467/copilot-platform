import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";

import messages from "@/messages/ru.json";
import { runMetricsCheck } from "@/modules/agents/metrics-analyst";
import { setAgentStatus } from "@/modules/agents/service";
import type { MetricCheck } from "@/modules/metrics/types";

import { runMetricsCheckAction, setAgentStatusAction } from "./actions";
import { INITIAL_AGENT_STATUS_STATE } from "./agent-status-state";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const ME = vi.hoisted(() => ({ memberId: "me", role: "member" }) as const);
vi.mock("@/lib/current-member", () => ({ getCurrentActor: async () => ME }));
vi.mock("@/modules/agents/metrics-analyst", () => ({
  runMetricsCheck: vi.fn(),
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
  const anomalies: MetricCheck[] = [
    {
      product: "payments",
      key: "conversion",
      day: "2026-12-14",
      value: 51,
      usual: 62,
      change: -11,
      isAnomaly: true,
    },
  ];

  it("новая аномалия — обновляет страницы, повторное — нет", async () => {
    vi.mocked(runMetricsCheck).mockResolvedValueOnce({
      outcome: "anomaly",
      isNew: false,
      anomalies,
    });
    expect((await runMetricsCheckAction()).message).toContain("уже сообщали");
    expect(revalidatePath).not.toHaveBeenCalled();

    vi.mocked(runMetricsCheck).mockResolvedValueOnce({
      outcome: "anomaly",
      isNew: true,
      anomalies,
    });
    const state = await runMetricsCheckAction();
    expect(state).toEqual({
      message: "Платежи, конверсия: 51% вместо обычных 62%. Уведомление создано.",
      isError: false,
    });
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("пауза, всё в норме, мало данных и сбой — свой текст", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(runMetricsCheck).mockResolvedValueOnce({ outcome: "paused" });
    expect((await runMetricsCheckAction()).message).toBe(t.metricsCheck.paused);
    vi.mocked(runMetricsCheck).mockResolvedValueOnce({ outcome: "no_anomaly" });
    expect((await runMetricsCheckAction()).message).toBe(t.metricsCheck.noAnomaly);
    vi.mocked(runMetricsCheck).mockResolvedValueOnce({ outcome: "no_data" });
    expect((await runMetricsCheckAction()).message).toBe(t.metricsCheck.noData);
    vi.mocked(runMetricsCheck).mockRejectedValueOnce(new Error("ECONNREFUSED"));
    expect(await runMetricsCheckAction()).toEqual({ message: t.metricsCheck.error, isError: true });
  });
});
