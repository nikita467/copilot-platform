import { beforeEach, describe, expect, it, vi } from "vitest";

import { findCurrentUser } from "@/lib/current-member";
import type { CurrentUser } from "@/modules/auth/types";
import { getProposal } from "@/modules/proposals/service";
import type { Proposal } from "@/modules/proposals/types";

import { GET } from "./route";

vi.mock("@/lib/current-member", () => ({ findCurrentUser: vi.fn() }));
vi.mock("@/modules/proposals/service", () => ({ getProposal: vi.fn() }));

const ID = "e0000000-0000-4000-8000-000000000001";
const get = (id: string) =>
  GET(new Request("http://localhost"), { params: Promise.resolve({ id }) });

beforeEach(() => {
  vi.mocked(getProposal).mockReset();
  vi.mocked(findCurrentUser).mockResolvedValue({
    memberId: "me",
    role: "member",
  } as CurrentUser);
});

describe("GET /api/assistant/proposals/[id]", () => {
  it("отдаёт предложение с готовой датой решения", async () => {
    vi.mocked(getProposal).mockResolvedValue({
      id: ID,
      status: "pending",
      staleReason: null,
      title: "Переназначить",
      reason: "Перегруз",
      task: null,
      decidedByName: null,
      decidedAt: null,
    });
    const response = await get(ID);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ id: ID, decidedAtLabel: null, canDecide: true });
  });

  it("наблюдатель прочитает, но решать не сможет", async () => {
    vi.mocked(findCurrentUser).mockResolvedValue({
      memberId: "me",
      role: "viewer",
    } as CurrentUser);
    vi.mocked(getProposal).mockResolvedValue({
      id: ID,
      status: "pending",
      decidedAt: null,
    } as Proposal);
    const response = await get(ID);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ id: ID, canDecide: false });
  });

  it("без входа — 401 без обращения к сервису", async () => {
    vi.mocked(findCurrentUser).mockResolvedValue(null);
    expect((await get(ID)).status).toBe(401);
    expect(getProposal).not.toHaveBeenCalled();
  });

  it("неверный id — 404 без обращения к сервису, нет предложения — тоже 404", async () => {
    expect((await get("1")).status).toBe(404);
    expect(getProposal).not.toHaveBeenCalled();
    vi.mocked(getProposal).mockResolvedValue(null);
    expect((await get(ID)).status).toBe(404);
  });
});
