/**
 * Коды отказа во входе. Auth.js передаёт их в браузер, форма превращает в текст.
 * Файл нарочно без импортов: его использует форма входа.
 */

/** Сломались мы, а не пароль неверный. */
export const LOGIN_UNAVAILABLE = "LoginUnavailable";

/** Слишком много попыток (ADR 0013). */
export const LOGIN_BLOCKED = "LoginBlocked";
