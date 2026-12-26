import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";

import messages from "@/messages/ru.json";
import { confirmProposal, rejectProposal } from "@/modules/proposals/service";
import type { Proposal, ProposalDecision } from "@/modules/proposals/types";

import { decideProposalAction } from "./actions";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const ME = vi.hoisted(() => ({ memberId: "me", role: "member" }) as const);
vi.mock("@/lib/current-member", () => ({ getCurrentActor: async () => ME }));
vi.mock("@/modules/proposals/service", () => ({
  confirmProposal: vi.fn(),
  rejectProposal: vi.fn(),
}));

const t = messages.Assistant.proposal;
const ID = "e0000000-0000-4000-8000-000000000001";
const proposal = { id: ID, status: "confirmed", decidedAt: null } as Proposal;

beforeEach(() => vi.resetAllMocks());

describe("decideProposalAction", () => {
  it("«confirm» подтверждает, «reject» отклоняет, страницы обновляются", async () => {
    vi.mocked(confirmProposal).mockResolvedValue(proposal);
    vi.mocked(rejectProposal).mockResolvedValue({ ...proposal, status: "rejected" });

    expect(await decideProposalAction(ID, "confirm")).toMatchObject({ success: true });
    expect(confirmProposal).toHaveBeenCalledExactlyOnceWith(ID, ME);
    expect(rejectProposal).not.toHaveBeenCalled();

    await decideProposalAction(ID, "reject");
    expect(rejectProposal).toHaveBeenCalledExactlyOnceWith(ID, ME);
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("неверный вход не доходит до сервиса", async () => {
    const failed = { success: false, message: t.notFound };
    expect(await decideProposalAction("1", "confirm")).toEqual(failed);
    expect(await decideProposalAction(ID, "delete" as ProposalDecision)).toEqual(failed);
    expect(confirmProposal).not.toHaveBeenCalled();
    expect(rejectProposal).not.toHaveBeenCalled();
  });

  it("роль не подходит — отказ, страницы не обновляются", async () => {
    const denied = { success: false, message: messages.Auth.forbidden };
    vi.mocked(confirmProposal).mockResolvedValue("forbidden");
    vi.mocked(rejectProposal).mockResolvedValue("forbidden");
    expect(await decideProposalAction(ID, "confirm")).toEqual(denied);
    expect(await decideProposalAction(ID, "reject")).toEqual(denied);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("сбой — понятный текст без подробностей", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(confirmProposal).mockRejectedValue(new Error("ECONNREFUSED"));
    expect(await decideProposalAction(ID, "confirm")).toEqual({
      success: false,
      message: t.saveError,
    });
  });
});
