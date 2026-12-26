import { z } from "zod";

import { PROPOSAL_DECISIONS, type ProposalDecision } from "@/modules/proposals/types";

const decisionSchema = z.object({ id: z.uuid(), decision: z.enum(PROPOSAL_DECISIONS) });

/** Решение приходит из браузера. null — id не uuid или решение неизвестно. */
export function parseProposalDecision(
  input: unknown,
): { id: string; decision: ProposalDecision } | null {
  const result = decisionSchema.safeParse(input);
  return result.success ? result.data : null;
}

/** id из адреса: всё, что не uuid, — null. */
export function parseProposalId(raw: unknown): string | null {
  const result = z.uuid().safeParse(raw);
  return result.success ? result.data : null;
}
