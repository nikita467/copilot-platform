import { beforeEach, describe, expect, it, vi } from "vitest";

import { demoRunner } from "@/modules/ai-services/demo-runner";
import { findAiService } from "@/modules/ai-services/repository";
import type { AiServiceRunner } from "@/modules/ai-services/runner";
import type { AiServiceRow } from "@/modules/ai-services/schema";
import { runAiService } from "@/modules/ai-services/service";
import { AI_SERVICE_KEYS, type AiServiceResult } from "@/modules/ai-services/types";
import type { AssistantSuggestion } from "@/modules/assistant/types";
import type { Actor } from "@/modules/auth/permissions";
import { recordAuditEvent } from "@/modules/audit/service";
import { saveSuggestionsInTransaction } from "@/modules/proposals/service";
import { TASK_TITLE_MAX_LENGTH } from "@/modules/tasks/task-limits";

vi.mock("@/modules/ai-services/repository", () => ({
  findAiService: vi.fn(),
  listAiServices: vi.fn(),
}));
vi.mock("@/lib/db/client", () => ({
  withTransaction: async <T>(work: (tx: string) => Promise<T>) => work("tx"),
}));
vi.mock("@/modules/proposals/service", () => ({ saveSuggestionsInTransaction: vi.fn() }));
vi.mock("@/modules/audit/service", () => ({
  recordAuditEvent: vi.fn(),
  listAiServiceRuns: vi.fn(),
  listAiServiceRunStats: vi.fn(),
}));

const find = vi.mocked(findAiService);
const record = vi.mocked(recordAuditEvent);
const save = vi.mocked(saveSuggestionsInTransaction);
const NOTHING = { proposals: [], pausedAgents: [] };
const ME: Actor = { memberId: "me", role: "member" };
const ENABLED = { id: "s1", key: "release_risks", status: "enabled" } as AiServiceRow;
const LIVE: AiServiceResult = { mode: "live", summary: "Ответ модели", sections: [] };
const run = vi.fn<AiServiceRunner["run"]>();
const runner: AiServiceRunner = { run };

beforeEach(() => {
  vi.resetAllMocks();
  find.mockResolvedValue(ENABLED);
  run.mockResolvedValue(LIVE);
  save.mockResolvedValue(NOTHING);
});

describe("demoRunner", () => {
  // «Объяснение аномалии» читает базу: см. explain-anomaly.test.ts и ai-services.db.test.ts.
  const keys = AI_SERVICE_KEYS.filter((key) => key !== "anomaly_explanation");

  it.each(keys)("%s: непустой результат с пометкой demo", async (key) => {
    const result = await demoRunner.run({ key, now: new Date(), memberId: "me" });
    expect(result.mode).toBe("demo");
    expect(result.summary).not.toBe("");
    expect(result.sections.every(({ items }) => items.length > 0)).toBe(true);
    expect(result.suggestedTask?.title.length ?? 0).toBeLessThanOrEqual(TASK_TITLE_MAX_LENGTH);
  });
});

describe("runAiService", () => {
  it("без подмены выполняет заготовку", async () => {
    expect(await runAiService("s1", ME)).toMatchObject({
      outcome: "done",
      result: { mode: "demo" },
    });
  });

  it("заготовку можно заменить: результат тот же по форме, режим попадает в журнал", async () => {
    expect(await runAiService("s1", ME, runner)).toEqual({
      outcome: "done",
      result: LIVE,
      ...NOTHING,
    });
    expect(run).toHaveBeenCalledWith(
      expect.objectContaining({ key: "release_risks", memberId: "me" }),
    );
    expect(record).toHaveBeenCalledOnce();
    expect(record).toHaveBeenCalledWith(
      {
        actorType: "human",
        actorMemberId: "me",
        action: "run",
        entityType: "ai_service",
        entityId: "s1",
        before: null,
        after: { mode: "live" },
      },
      "tx",
    );
  });

  it("предложения сохраняются в той же транзакции, что и запуск, и в результат не попадают", async () => {
    const suggestions = [{ title: "Передать" }] as AssistantSuggestion[];
    run.mockResolvedValue({ ...LIVE, suggestions });
    const done = await runAiService("s1", ME, runner);
    expect(save).toHaveBeenCalledExactlyOnceWith("tx", suggestions, "me");
    expect(done).toEqual({ outcome: "done", result: LIVE, ...NOTHING });
  });

  it("выключенный сервис не запускается и объясняет почему", async () => {
    find.mockResolvedValue({ ...ENABLED, status: "disabled", disabledReason: "Нет источника." });
    expect(await runAiService("s1", ME, runner)).toEqual({
      outcome: "disabled",
      reason: "Нет источника.",
    });
    expect(run).not.toHaveBeenCalled();
    expect(record).not.toHaveBeenCalled();
  });

  it("наблюдатель не запускает: ни выполнения, ни записи в журнал", async () => {
    expect(await runAiService("s1", { ...ME, role: "viewer" }, runner)).toEqual({
      outcome: "forbidden",
    });
    expect(run).not.toHaveBeenCalled();
    expect(record).not.toHaveBeenCalled();
  });

  it("сервиса нет — ничего не выполняется", async () => {
    find.mockResolvedValue(undefined);
    expect(await runAiService("s1", ME, runner)).toEqual({ outcome: "not_found" });
    expect(run).not.toHaveBeenCalled();
  });

  it("сбой выполнения в журнал не попадает", async () => {
    run.mockRejectedValue(new Error("сбой"));
    await expect(runAiService("s1", ME, runner)).rejects.toThrow("сбой");
    expect(record).not.toHaveBeenCalled();
  });

  it("журнал не записался — результата нет", async () => {
    record.mockRejectedValue(new Error("нет базы"));
    await expect(runAiService("s1", ME, runner)).rejects.toThrow("нет базы");
  });
});
