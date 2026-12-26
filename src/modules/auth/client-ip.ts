import { isIP } from "node:net";

/** Адрес узнать не удалось: у всех таких запросов один общий счётчик. */
export const UNKNOWN_IP = "unknown";

/**
 * У IPv6 берём первые 64 бита: обычно провайдер выдаёт одному человеку всю такую сеть,
 * и иначе он получал бы новый счётчик, просто сменив адрес внутри неё.
 */
function toNetwork(ipv6: string): string {
  const [head, tail] = ipv6.split("::");
  const left = head === "" ? [] : head.split(":");
  const right = tail ? tail.split(":") : [];
  const zeros = ipv6.includes("::") ? Array(8 - left.length - right.length).fill("0") : [];
  return [...left, ...zeros, ...right].slice(0, 4).join(":") + "::/64";
}

/**
 * Адрес, с которого пришёл запрос, из заголовка x-forwarded-for. Vercel пишет его сам и не даёт
 * подменить. Если адресов несколько, верим последнему: его добавил ближайший к нам сервер,
 * а предыдущие мог прислать сам посетитель (ADR 0013).
 */
export function readClientIp(forwardedFor: unknown): string {
  if (typeof forwardedFor !== "string") return UNKNOWN_IP;
  const last = forwardedFor.split(",").at(-1)?.trim().toLowerCase() ?? "";
  // IPv4 внутри IPv6 (::ffff:203.0.113.1) — это обычный IPv4.
  const ip = last.replace(/^::ffff:(?=\d+\.)/, "");
  if (isIP(ip) === 4) return ip;
  if (isIP(ip) !== 6) return UNKNOWN_IP;
  // URL приводит разные записи одного адреса к одной: 2001:0DB8:0:… → 2001:db8::…
  return toNetwork(new URL(`http://[${ip.split("%")[0]}]`).hostname.slice(1, -1));
}
