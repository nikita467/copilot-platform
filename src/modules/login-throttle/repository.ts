import { and, eq, gt, inArray, lte, sql } from "drizzle-orm";

import { getDb, type DbTransaction } from "@/lib/db/client";
import { loginThrottles } from "@/modules/login-throttle/schema";
import type { LoginThrottleKind } from "@/modules/login-throttle/types";

export type ThrottleKey = { kind: LoginThrottleKind; keyHash: string };

type CountInput = ThrottleKey & { limit: number; now: Date; expiresAt: Date };

const matches = ({ kind, keyHash }: ThrottleKey) =>
  and(eq(loginThrottles.kind, kind), eq(loginThrottles.keyHash, keyHash));

/**
 * Прибавляет попытку и возвращает, сколько их стало. Один запрос: одновременные попытки
 * встают в очередь на строке, и ни одна не проскочит мимо счёта.
 * Истёкший счётчик начинается заново. Попытка сверх предела ставит паузу до expiresAt;
 * следующие её не продлевают, и счётчик дальше limit + 1 не растёт.
 */
export async function countAttempt(
  tx: DbTransaction,
  { kind, keyHash, limit, now, expiresAt }: CountInput,
): Promise<number> {
  const { attempts, expiresAt: end } = loginThrottles;
  const expired = lte(end, now);
  const [row] = await tx
    .insert(loginThrottles)
    .values({ kind, keyHash, attempts: 1, expiresAt })
    .onConflictDoUpdate({
      target: [loginThrottles.kind, loginThrottles.keyHash],
      set: {
        attempts: sql`case when ${expired} then 1 else least(${attempts} + 1, ${limit}::int + 1) end`,
        expiresAt: sql`case when ${expired} or ${attempts} = ${limit}::int then excluded.expires_at else ${end} end`,
        updatedAt: now,
      },
    })
    .returning({ attempts });
  return row.attempts;
}

/** Забывает попытки: человек вошёл. */
export async function deleteCounter(tx: DbTransaction, key: ThrottleKey): Promise<void> {
  await tx.delete(loginThrottles).where(matches(key));
}

/** Снимает одну попытку: она оказалась удачной. */
export async function uncountAttempt(tx: DbTransaction, key: ThrottleKey): Promise<void> {
  await tx
    .update(loginThrottles)
    .set({ attempts: sql`${loginThrottles.attempts} - 1` })
    .where(and(matches(key), gt(loginThrottles.attempts, 0)));
}

/** Сколько истёкших счётчиков убираем за раз, чтобы не задерживать вход. */
const CLEANUP_BATCH = 100;

/** Удаляет истёкшие счётчики. Занятые другим входом пропускает: ждать их незачем. */
export async function deleteExpiredCounters(now: Date): Promise<void> {
  const db = getDb();
  await db.transaction(async (tx) => {
    const expired = await tx
      .select({ id: loginThrottles.id })
      .from(loginThrottles)
      .where(lte(loginThrottles.expiresAt, now))
      .limit(CLEANUP_BATCH)
      .for("update", { skipLocked: true });
    if (expired.length === 0) return;
    await tx.delete(loginThrottles).where(
      inArray(
        loginThrottles.id,
        expired.map(({ id }) => id),
      ),
    );
  });
}
