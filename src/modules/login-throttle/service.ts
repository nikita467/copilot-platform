import { createHmac } from "node:crypto";

import { withTransaction } from "@/lib/db/client";
import { readAuthSecret } from "@/modules/auth/auth-env";
import {
  countAttempt,
  deleteCounter,
  deleteExpiredCounters,
  type ThrottleKey,
  uncountAttempt,
} from "@/modules/login-throttle/repository";
import {
  LOGIN_ATTEMPT_LIMITS,
  LOGIN_THROTTLE_KINDS,
  LOGIN_WINDOW_MINUTES,
  type LoginSource,
  type LoginThrottleKind,
} from "@/modules/login-throttle/types";

// Защита от подбора пароля (ADR 0013). Существует ли почта, здесь не знают и не проверяют:
// для любой почты счёт и отказ одинаковые, поэтому они не подсказывают, кто есть в системе.

const WINDOW_MS = LOGIN_WINDOW_MINUTES * 60 * 1000;

/** Хеш с ключом: по таблице без ключа нельзя узнать ни почту, ни адрес, даже перебором. */
function toKey(kind: LoginThrottleKind, { email, ip }: LoginSource): ThrottleKey {
  const parts = { ip: [ip], email_ip: [email, ip], email: [email] }[kind];
  const keyHash = createHmac("sha256", readAuthSecret())
    .update(JSON.stringify(["login-throttle", kind, ...parts]))
    .digest("hex");
  return { kind, keyHash };
}

/**
 * Засчитывает попытку входа и говорит, можно ли проверять пароль. Звать до проверки пароля:
 * иначе сотня одновременных запросов успела бы проверить сотню паролей.
 *
 * Счётчики идут по порядку, на первом превышении останавливаемся. Поэтому один адрес после
 * пяти ошибок перестаёт увеличивать общий счётчик почты и не может быстро закрыть чужой вход.
 */
export async function registerLoginAttempt(
  source: LoginSource,
  now: Date,
): Promise<"allowed" | "blocked"> {
  await deleteExpiredCounters(now);
  const expiresAt = new Date(now.getTime() + WINDOW_MS);
  return withTransaction(async (tx) => {
    for (const kind of LOGIN_THROTTLE_KINDS) {
      const limit = LOGIN_ATTEMPT_LIMITS[kind];
      const attempts = await countAttempt(tx, { ...toKey(kind, source), limit, now, expiresAt });
      if (attempts > limit) {
        // Без почты и адреса: лог читают не только те, кому их можно видеть.
        console.warn(`Вход закрыт на время: превышен предел попыток (${kind})`);
        return "blocked";
      }
    }
    return "allowed";
  });
}

/**
 * Вход удался: ошибки этой почты с этого адреса забываем, а из общих счётчиков убираем только
 * саму удачную попытку. Обнулять их нельзя: чужой подбор той же почты продолжается, а с одного
 * адреса можно было бы входить в свою запись и снова подбирать чужие.
 */
export async function registerLoginSuccess(source: LoginSource): Promise<void> {
  await withTransaction(async (tx) => {
    // Порядок тот же, что при счёте: так два входа не заблокируют друг друга.
    await uncountAttempt(tx, toKey("ip", source));
    await deleteCounter(tx, toKey("email_ip", source));
    await uncountAttempt(tx, toKey("email", source));
  });
}
