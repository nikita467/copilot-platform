import { formatDateTime } from "@/lib/format";
import { can } from "@/modules/auth/permissions";
import type { Proposal, ProposalView } from "@/modules/proposals/types";
import type { AppRole } from "@/modules/users/schema";

/** Предложение для браузера: дату форматирует сервер, а кнопки зависят от роли того, кто смотрит. */
export function toProposalView(
  { decidedAt, ...proposal }: Proposal,
  viewerRole: AppRole,
): ProposalView {
  return {
    ...proposal,
    decidedAtLabel: decidedAt && formatDateTime(decidedAt),
    canDecide: can(viewerRole, "proposals.decide"),
  };
}
