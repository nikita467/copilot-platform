export const LOGIN_PATH = "/login";

/** Куда ведём после входа, если человек не шёл на конкретную страницу. */
export const AFTER_LOGIN_PATH = "/dashboard";

/** Имя параметра — как у Auth.js. */
export const CALLBACK_PARAM = "callbackUrl";

// Адрес нужен только для разбора: сам он никуда не попадает.
const BASE = "http://internal.invalid";

/**
 * Куда вернуться после входа. Параметр приходит из адреса, то есть от кого угодно: пускаем только
 * пути внутри приложения. Иначе ссылка «/login?callbackUrl=https://злой.сайт» увела бы человека
 * на чужую страницу сразу после ввода пароля.
 */
export function safeCallbackPath(raw: unknown): string {
  if (typeof raw !== "string" || !raw.startsWith("/")) return AFTER_LOGIN_PATH;
  // Разбирает тот же алгоритм, что и в браузере: «//сайт», «/\сайт» и «/<tab>/сайт» — чужие адреса.
  const url = URL.parse(raw, BASE);
  if (url === null || url.origin !== BASE) return AFTER_LOGIN_PATH;
  const path = url.pathname + url.search + url.hash;
  // «/.//сайт» после разбора превращается в «//сайт» — это снова чужой адрес.
  if (path.startsWith("//")) return AFTER_LOGIN_PATH;
  const leadsNowhere = url.pathname === LOGIN_PATH || url.pathname.startsWith("/api/");
  return leadsNowhere ? AFTER_LOGIN_PATH : path;
}

/** Адрес входа, который помнит, куда человек шёл. */
export function buildLoginHref(from: string): string {
  const target = safeCallbackPath(from);
  if (target === AFTER_LOGIN_PATH) return LOGIN_PATH;
  return `${LOGIN_PATH}?${new URLSearchParams({ [CALLBACK_PARAM]: target })}`;
}
