import { beforeEach, describe, expect, it, vi } from "vitest";

import { runAiService } from "@/modules/ai-services/service";
import type { AiServiceResult } from "@/modules/ai-services/types";
import type { Proposal } from "@/modules/proposals/types";

import { runAiServiceAction } from "./actions";
import { buildCatalogHref, parseAiServiceId, parseCategory } from "./query";

const revalidatePath = vi.hoisted(() => vi.fn());
vi.mock("next/cache", () => ({ revalidatePath }));
const ME = vi.hoisted(() => ({ memberId: "me", role: "member" }) as const);
vi.mock("@/lib/current-member", () => ({ getCurrentActor: async () => ME }));
vi.mock("@/modules/ai-services/service", () => ({ runAiService: vi.fn() }));

const ID = "a1000000-0000-4000-8000-000000000001";
const RESULT: AiServiceResult = { mode: "demo", summary: "Вывод", sections: [] };
const run = vi.mocked(runAiService);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("runAiServiceAction", () => {
  it("отдаёт результат и обновляет счётчик с историей", async () => {
    run.mockResolvedValue({ outcome: "done", result: RESULT, proposals: [], pausedAgents: [] });
    expect(await runAiServiceAction(ID)).toEqual({
      status: "done",
      result: RESULT,
      proposals: [],
      proposalsNote: null,
    });
    expect(run).toHaveBeenCalledWith(ID, ME);
    expect(revalidatePath).toHaveBeenCalledWith("/ai-services", "layout");
  });

  it("предложения — карточками с кнопками, агент на паузе — пометкой", async () => {
    const proposal = { id: "p1", status: "pending", decidedAt: null } as Proposal;
    run.mockResolvedValue({
      outcome: "done",
      result: RESULT,
      proposals: [proposal],
      pausedAgents: ["Планировщик"],
    });
    expect(await runAiServiceAction(ID)).toMatchObject({
      proposals: [{ id: "p1", canDecide: true, decidedAtLabel: null }],
      // Участник агентами не управляет: включить агента ему не советуем.
      proposalsNote: "Планировщик на паузе, поэтому новых предложений нет.",
    });
    expect(revalidatePath).toHaveBeenCalledWith("/team");
  });

  it("выключенный — причина", async () => {
    run.mockResolvedValue({ outcome: "disabled", reason: "Почему" });
    expect(await runAiServiceAction(ID)).toEqual({ status: "disabled", reason: "Почему" });
  });

  it("роль не подходит — отказ, страница не обновляется", async () => {
    run.mockResolvedValue({ outcome: "forbidden" });
    expect(await runAiServiceAction(ID)).toEqual({ status: "forbidden" });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("неверный id до сервиса не доходит", async () => {
    expect(await runAiServiceAction("1 or 1=1")).toEqual({ status: "error" });
    expect(run).not.toHaveBeenCalled();
  });

  it("сбой и пропавший сервис — ошибка без подробностей", async () => {
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    run.mockRejectedValueOnce(new Error("пароль базы"));
    expect(await runAiServiceAction(ID)).toEqual({ status: "error" });
    run.mockResolvedValueOnce({ outcome: "not_found" });
    expect(await runAiServiceAction(ID)).toEqual({ status: "error" });
  });
});

describe("адреса раздела", () => {
  it("категория: известная остаётся, любая другая — «Все»", () => {
    expect(parseCategory({ category: "text" })).toBe("text");
    expect(parseCategory({ category: "hack" })).toBeNull();
    expect(parseCategory({ category: ["text", "research"] })).toBeNull();
    expect(parseCategory({})).toBeNull();
  });

  it("«Все» в адрес не пишется, id — только uuid", () => {
    expect(buildCatalogHref(null)).toBe("/ai-services");
    expect(buildCatalogHref("research")).toBe("/ai-services?category=research");
    expect(parseAiServiceId(ID)).toBe(ID);
    expect(parseAiServiceId("nope")).toBeNull();
  });
});
