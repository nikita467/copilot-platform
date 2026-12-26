import { withTransaction } from "@/lib/db/client";
import { findAgentByKeyForUpdate } from "@/modules/agents/repository";
import { answerOverload } from "@/modules/assistant/answers/overload";
import { can, type Actor } from "@/modules/auth/permissions";
import { getPendingReassignments, saveSuggestionsInTransaction } from "@/modules/proposals/service";
import { getBacklog } from "@/modules/tasks/service";
import { isOverloaded } from "@/modules/team/load";
import { getTeamLoad } from "@/modules/team/service";

// Агент «Планировщик нагрузки». Сам задачи не меняет: предложение сохраняет сервис предложений,
// а задачу передаст только человек, который его подтвердит.

export type WorkloadCheckResult =
  /** Проверку запускает только владелец. */
  | { outcome: "forbidden" }
  | { outcome: "paused" }
  | { outcome: "no_overload" }
  /** Перегруз есть, но прежнее предложение ещё не решено: нового не создаём. */
  | { outcome: "already_pending" }
  /** Перегруз есть, но любая передача оставит или создаст перегруз. */
  | { outcome: "no_option" }
  | { outcome: "created"; count: number };

/**
 * Ищет перегруженных и предлагает, кому передать задачу. На человека — не больше одного
 * нерешённого предложения, даже если проверку запустили несколько раз одновременно.
 * `actor` — человек, который запустил проверку. Нужно право agents.manage.
 */
export async function runWorkloadCheck(actor: Actor): Promise<WorkloadCheckResult> {
  if (!can(actor.role, "agents.manage")) return { outcome: "forbidden" };
  return withTransaction(async (tx) => {
    const agent = await findAgentByKeyForUpdate(tx, "load_planner");
    if (agent?.status !== "active") return { outcome: "paused" };

    const load = await getTeamLoad(tx);
    const overloaded = load.filter(isOverloaded);
    if (overloaded.length === 0) return { outcome: "no_overload" };

    const pending = await getPendingReassignments(tx);
    const waiting = new Set(pending.map(({ fromMemberId }) => fromMemberId));
    const suggestions = answerOverload(load, await getBacklog(tx)).suggestions.filter(
      (item) => item.kind === "reassign_task" && !waiting.has(item.fromMemberId),
    );
    if (suggestions.length === 0) {
      const hasPending = overloaded.some(({ id }) => waiting.has(id));
      return { outcome: hasPending ? "already_pending" : "no_option" };
    }

    const { proposals } = await saveSuggestionsInTransaction(tx, suggestions, actor.memberId);
    return { outcome: "created", count: proposals.length };
  });
}
