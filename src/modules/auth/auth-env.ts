/** Короче — ключ можно подобрать и подделать вход. */
export const MIN_AUTH_SECRET_LENGTH = 32;

/**
 * Достаёт ключ, которым подписана и зашифрована cookie входа.
 * Принимает env параметром, чтобы функцию было легко проверить тестом.
 */
export function readAuthSecret(env: Record<string, string | undefined> = process.env): string {
  const secret = env.NEXTAUTH_SECRET?.trim() ?? "";
  if (secret === "") {
    throw new Error("Не задан NEXTAUTH_SECRET — впиши его в .env.local (см. .env.example)");
  }
  if (secret.length < MIN_AUTH_SECRET_LENGTH) {
    throw new Error(
      `NEXTAUTH_SECRET слишком короткий: нужно не меньше ${MIN_AUTH_SECRET_LENGTH} символов`,
    );
  }
  return secret;
}
