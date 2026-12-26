import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { findCurrentUser } from "@/lib/current-member";
import messages from "@/messages/ru.json";
import { getAssistant } from "@/modules/assistant/service";
import type { AssistantAnswer, AssistantSuggestion } from "@/modules/assistant/types";
import type { CurrentUser } from "@/modules/auth/types";
import { saveSuggestions } from "@/modules/proposals/service";
import type { Proposal } from "@/modules/proposals/types";

import { POST } from "./route";

vi.mock("@/lib/current-member", () => ({ findCurrentUser: vi.fn() }));
vi.mock("@/modules/assistant/service", () => ({ getAssistant: vi.fn() }));

vi.mock("@/modules/proposals/service", () => ({ saveSuggestions: vi.fn() }));

const answer = vi.fn();
vi.mocked(getAssistant).mockReturnValue({ answer });

const post = (body: string) =>
  POST(new Request("http://localhost/api/assistant", { method: "POST", body }));

beforeEach(() => {
  vi.mocked(findCurrentUser).mockResolvedValue({
    memberId: "me",
    role: "member",
  } as CurrentUser);
});
afterEach(() => {
  answer.mockReset();
  vi.restoreAllMocks();
  vi.mocked(getAssistant).mockReturnValue({ answer });
});

describe("POST /api/assistant", () => {
  it("отдаёт ответ ассистента и сохранённые предложения", async () => {
    const suggestions = [{ title: "Переназначить" }] as AssistantSuggestion[];
    const base = { mode: "demo", summary: "Готово", sections: [] } as const;
    answer.mockResolvedValue({ ...base, sections: [], suggestions } satisfies AssistantAnswer);
    vi.mocked(saveSuggestions).mockResolvedValue({
      proposals: [{ id: "p1", status: "pending", decidedAt: null } as Proposal],
      pausedAgents: [],
    });
    const response = await post(JSON.stringify({ scenario: "overdue" }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      ...base,
      proposals: [{ id: "p1", status: "pending", decidedAtLabel: null, canDecide: true }],
    });
    expect(vi.mocked(saveSuggestions).mock.calls[0]).toEqual([
      suggestions,
      { memberId: "me", role: "member" },
    ]);
    expect(answer.mock.calls[0][0]).toBe("overdue");
  });

  it("агент на паузе — в ответе пометка рядом с прежней оговоркой", async () => {
    const suggestions = [{ title: "Переназначить" }] as AssistantSuggestion[];
    answer.mockResolvedValue({ summary: "Готово", suggestions, note: "Оговорка." });
    vi.mocked(saveSuggestions).mockResolvedValue({ proposals: [], pausedAgents: ["Агент"] });
    const reply = await (await post(JSON.stringify({ scenario: "overload" }))).json();
    expect(reply.note).toMatch(/^Оговорка\. Агент на паузе/);
    expect(reply.proposals).toEqual([]);
  });

  it("включить агента советуем только тому, кто может", async () => {
    const suggestions = [{ title: "Переназначить" }] as AssistantSuggestion[];
    answer.mockResolvedValue({ summary: "Готово", suggestions });
    vi.mocked(saveSuggestions).mockResolvedValue({ proposals: [], pausedAgents: ["Агент"] });
    const noteFor = async (role: CurrentUser["role"]) => {
      vi.mocked(findCurrentUser).mockResolvedValue({ memberId: "me", role } as CurrentUser);
      return (await (await post(JSON.stringify({ scenario: "overload" }))).json()).note;
    };
    expect(await noteFor("owner")).toContain("Включить его можно");
    expect(await noteFor("member")).toBe("Агент на паузе, поэтому новых предложений нет.");
  });

  it("роль не может решать — ответ есть, вместо карточек пометка", async () => {
    vi.mocked(findCurrentUser).mockResolvedValue({
      memberId: "me",
      role: "viewer",
    } as CurrentUser);
    const suggestions = [{ title: "Переназначить" }] as AssistantSuggestion[];
    answer.mockResolvedValue({ summary: "Готово", suggestions, note: "Оговорка." });
    vi.mocked(saveSuggestions).mockResolvedValue("forbidden");
    const response = await post(JSON.stringify({ scenario: "overload" }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      summary: "Готово",
      note: `Оговорка. ${messages.Assistant.proposalsForbidden}`,
      proposals: [],
    });
    expect(vi.mocked(saveSuggestions).mock.lastCall?.[1]).toEqual({
      memberId: "me",
      role: "viewer",
    });
  });

  it("неизвестный сценарий или не JSON — 400, ассистент не вызван", async () => {
    for (const body of [JSON.stringify({ scenario: "delete_all" }), "{}", "не json"]) {
      expect((await post(body)).status).toBe(400);
    }
    expect(answer).not.toHaveBeenCalled();
  });

  it("без входа — 401, ассистент не вызван", async () => {
    vi.mocked(findCurrentUser).mockResolvedValue(null);
    const response = await post(JSON.stringify({ scenario: "overdue" }));
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: messages.Auth.loginRequired });
    expect(answer).not.toHaveBeenCalled();
  });

  it("сбой — 500 без подробностей", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    answer.mockRejectedValue(new Error("connect ECONNREFUSED 5432"));
    const response = await post(JSON.stringify({ scenario: "overdue" }));
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: messages.Assistant.errorTitle });
  });
});
