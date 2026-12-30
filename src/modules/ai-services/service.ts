import { withTransaction } from "@/lib/db/client";
import { DEMO_DISCUSSION } from "@/modules/ai-services/demo-discussion";
import {
  findAiService,
  findEnabledAiServiceId,
  listAiServices,
} from "@/modules/ai-services/repository";
import { type AiServiceRunner, getAiServiceRunner } from "@/modules/ai-services/runner";
import type { AiServiceRow } from "@/modules/ai-services/schema";
import type {
  AiService,
  AiServiceCard,
  AiServiceCategory,
  AiServiceKey,
  AiServiceListItem,
  AiServiceResult,
  AiServiceRun,
} from "@/modules/ai-services/types";
import {
  listAiServiceRuns,
  listAiServiceRunStats,
  recordAuditEvent,
} from "@/modules/audit/service";
import type { AuditEvent } from "@/modules/audit/types";
import { can, type Actor } from "@/modules/auth/permissions";
import { saveSuggestionsInTransaction, type SavedSuggestions } from "@/modules/proposals/service";

// Сервис показывает и предлагает, а данные проекта не меняет (ADR 0006). В журнал пишется
// только сам запуск, а предложения ждут решения человека (ADR 0005). Права (ADR 0012): смотрят все роли, запускают владелец и участник.

const NO_RUNS = { runs: 0, lastRunAt: null };

const toAiService = (row: AiServiceRow): AiService => ({
  id: row.id,
  key: row.key,
  name: row.name,
  description: row.description,
  category: row.category,
  inputDescription: row.inputDescription,
  outputDescription: row.outputDescription,
  examples: row.examples,
  status: row.status,
  disabledReason: row.disabledReason,
});

const toRun = ({ id, actorName, createdAt, after }: AuditEvent): AiServiceRun => ({
  id,
  actorName,
  createdAt: createdAt.toISOString(),
  mode: after?.mode === "live" ? "live" : "demo",
});

/** Каталог по алфавиту со счётчиком запусков. null — все категории. */
export async function getAiServices(
  category: AiServiceCategory | null,
): Promise<{ items: AiServiceListItem[]; total: number }> {
  const [rows, stats] = await Promise.all([listAiServices(), listAiServiceRunStats()]);
  const items = rows
    .filter((row) => category === null || row.category === category)
    .map((row) => ({ ...toAiService(row), ...(stats.get(row.id) ?? NO_RUNS) }));
  return { items, total: rows.length };
}

/** Сервис, счётчик и последние запуски, новые сверху. null — сервиса нет. */
export async function getAiServiceCard(id: string): Promise<AiServiceCard | null> {
  const row = await findAiService(id);
  if (!row) return null;

  const [stats, events] = await Promise.all([listAiServiceRunStats(), listAiServiceRuns(id)]);
  return {
    ...toAiService(row),
    ...(stats.get(id) ?? NO_RUNS),
    history: events.map(toRun),
    sampleInput: row.key === "discussion_summary" ? DEMO_DISCUSSION : null,
  };
}

/** id сервиса, чтобы сослаться на него с другого экрана. null — его нет или он выключен. */
export async function getEnabledAiServiceId(key: AiServiceKey): Promise<string | null> {
  return (await findEnabledAiServiceId(key)) ?? null;
}

export type RunAiServiceResult =
  | { outcome: "forbidden" }
  | { outcome: "not_found" }
  | { outcome: "disabled"; reason: string }
  | ({ outcome: "done"; result: AiServiceResult } & SavedSuggestions);

/**
 * Запускает сервис от имени человека. Выключенный не выполняется и возвращает причину.
 * Запуск попадает в журнал, только если ответ получен. Если журнал не записался — это ошибка,
 * и результат не показываем: иначе счётчик разошёлся бы с тем, что видел человек.
 * Модель может отвечать долго, поэтому транзакция начинается после ответа: в ней запуск
 * и предложения. Предложения сохраняются, только если роль может их решать.
 */
export async function runAiService(
  id: string,
  { memberId, role }: Actor,
  runner: AiServiceRunner = getAiServiceRunner(),
): Promise<RunAiServiceResult> {
  if (!can(role, "aiServices.run")) return { outcome: "forbidden" };
  const service = await findAiService(id);
  if (!service) return { outcome: "not_found" };
  if (service.status === "disabled") {
    return { outcome: "disabled", reason: service.disabledReason ?? "" };
  }

  const { suggestions = [], ...result } = await runner.run({
    key: service.key,
    now: new Date(),
    memberId,
  });
  const allowed = can(role, "proposals.decide") ? suggestions : [];
  const saved = await withTransaction(async (tx) => {
    await recordAuditEvent(
      {
        actorType: "human",
        actorMemberId: memberId,
        action: "run",
        entityType: "ai_service",
        entityId: id,
        before: null,
        after: { mode: result.mode },
      },
      tx,
    );
    return saveSuggestionsInTransaction(tx, allowed, memberId);
  });
  return { outcome: "done", result, ...saved };
}
