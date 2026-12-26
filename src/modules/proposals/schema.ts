import { sql } from "drizzle-orm";
import {
  check,
  index,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { z } from "zod";

import { baseColumns } from "@/lib/db/columns";
import { agents } from "@/modules/agents/schema";
import { PROPOSAL_ACTIONS, PROPOSAL_STATUSES, STALE_REASONS } from "@/modules/proposals/types";
import { RICE_IMPACT_VALUES } from "@/modules/tasks/task-limits";
import { tasks } from "@/modules/tasks/schema";
import { teamMembers } from "@/modules/team/schema";

export const proposalAction = pgEnum("proposal_action", PROPOSAL_ACTIONS);
export const proposalStatus = pgEnum("proposal_status", PROPOSAL_STATUSES);
export const proposalStaleReason = pgEnum("proposal_stale_reason", STALE_REASONS);

/** Данные действия «переназначить»: у кого задача была и кому её отдать. */
export const reassignPayloadSchema = z.object({ fromMemberId: z.uuid(), toMemberId: z.uuid() });
export type ReassignPayload = z.infer<typeof reassignPayloadSchema>;

const impactSchema = z.literal([...RICE_IMPACT_VALUES]);

/** Данные действия «поднять приоритет»: влияние в RICE было и станет. */
export const raisePriorityPayloadSchema = z.object({
  fromImpact: impactSchema,
  toImpact: impactSchema,
});
export type RaisePriorityPayload = z.infer<typeof raisePriorityPayloadSchema>;

export type ProposalPayload = ReassignPayload | RaisePriorityPayload;

/**
 * Предложения ассистента (ADR 0005). Само предложение ничего не меняет:
 * действие выполняется, только когда человек его подтвердит.
 */
export const assistantProposals = pgTable(
  "assistant_proposals",
  {
    ...baseColumns,
    actionType: proposalAction("action_type").notNull(),
    taskId: uuid("task_id")
      .notNull()
      .references(() => tasks.id),
    // Агент, который это предложил. null — агентов в базе ещё не было.
    agentId: uuid("agent_id").references(() => agents.id),
    payload: jsonb("payload").$type<ProposalPayload>().notNull(),
    // Текст, который человек видел, когда решал: потом имена и цифры могут измениться.
    title: text("title").notNull(),
    reason: text("reason").notNull(),
    status: proposalStatus("status").notNull().default("pending"),
    staleReason: proposalStaleReason("stale_reason"),
    decidedBy: uuid("decided_by").references(() => teamMembers.id),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
  },
  (table) => [
    index("assistant_proposals_task_id_idx").on(table.taskId),
    // По одной задаче ждёт решения не больше одного предложения каждого типа.
    uniqueIndex("assistant_proposals_one_pending_idx")
      .on(table.taskId, table.actionType)
      .where(sql`${table.status} = 'pending' and ${table.deletedAt} is null`),
    check(
      "assistant_proposals_decision_matches_status",
      sql`(${table.status} = 'pending' and ${table.decidedBy} is null and ${table.decidedAt} is null)
        or (${table.status} <> 'pending' and ${table.decidedBy} is not null and ${table.decidedAt} is not null)`,
    ),
    check(
      "assistant_proposals_stale_reason_matches_status",
      sql`(${table.status} = 'stale') = (${table.staleReason} is not null)`,
    ),
  ],
);

export type ProposalRow = typeof assistantProposals.$inferSelect;
export type NewProposalRow = typeof assistantProposals.$inferInsert;
