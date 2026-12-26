import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";

/*
 * Хеш пароля на scrypt из node:crypto — без сторонних библиотек (ADR 0012).
 * Формат строки: scrypt$<N>$<r>$<p>$<соль base64>$<хеш base64>. Параметры хранятся в самом хеше,
 * поэтому их можно усилить позже, и старые хеши продолжат проверяться.
 */

export type ScryptParams = { N: number; r: number; p: number };

/** Рекомендация OWASP для scrypt: N = 2^17, r = 8, p = 1 (около 128 МБ памяти на хеш). */
export const DEFAULT_SCRYPT_PARAMS: ScryptParams = { N: 2 ** 17, r: 8, p: 1 };

const PREFIX = "scrypt";
const SALT_BYTES = 16;
const KEY_BYTES = 64;

function deriveKey(password: string, salt: Buffer, { N, r, p }: ScryptParams): Promise<Buffer> {
  // Памяти scrypt нужно 128·N·r байт; запас вдвое, иначе Node откажет при больших N.
  const options: ScryptOptions = { N, r, p, maxmem: 256 * N * r };
  return new Promise((resolve, reject) => {
    scrypt(password.normalize("NFKC"), salt, KEY_BYTES, options, (error, key) =>
      error ? reject(error) : resolve(key),
    );
  });
}

/** Хеш с новой случайной солью: один и тот же пароль каждый раз даёт разную строку. */
export async function hashPassword(
  password: string,
  params: ScryptParams = DEFAULT_SCRYPT_PARAMS,
): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const key = await deriveKey(password, salt, params);
  return [
    PREFIX,
    params.N,
    params.r,
    params.p,
    salt.toString("base64"),
    key.toString("base64"),
  ].join("$");
}

type ParsedHash = { params: ScryptParams; salt: Buffer; key: Buffer };

function parseHash(stored: string): ParsedHash | null {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== PREFIX) return null;
  const [N, r, p] = parts.slice(1, 4).map(Number);
  if (![N, r, p].every((n) => Number.isInteger(n) && n > 0)) return null;
  const salt = Buffer.from(parts[4], "base64");
  const key = Buffer.from(parts[5], "base64");
  if (salt.length === 0 || key.length !== KEY_BYTES) return null;
  return { params: { N, r, p }, salt, key };
}

/**
 * Совпадает ли пароль с хешем. Сравнение за постоянное время, чтобы по скорости ответа
 * нельзя было угадывать хеш. Испорченный хеш — просто «не совпадает», без исключения.
 */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parsed = parseHash(stored);
  if (parsed === null) return false;
  const key = await deriveKey(password, parsed.salt, parsed.params);
  return timingSafeEqual(key, parsed.key);
}
