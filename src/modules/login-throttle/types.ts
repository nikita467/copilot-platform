/**
 * Что считаем при входе (ADR 0013). Из этого списка строится enum в schema.ts.
 * ip — все попытки с одного адреса; email_ip — одна почта с одного адреса;
 * email — одна почта с любых адресов.
 */
export const LOGIN_THROTTLE_KINDS = ["ip", "email_ip", "email"] as const;
export type LoginThrottleKind = (typeof LOGIN_THROTTLE_KINDS)[number];

/** Сколько неудачных попыток можно сделать за окно. Следующая закрывает вход. */
export const LOGIN_ATTEMPT_LIMITS: Record<LoginThrottleKind, number> = {
  ip: 30,
  email_ip: 5,
  email: 50,
};

/** И окно, за которое считаем попытки, и пауза после превышения. */
export const LOGIN_WINDOW_MINUTES = 15;

/** Кто входит. Почта уже приведена к нижнему регистру схемой входа. */
export type LoginSource = { email: string; ip: string };
