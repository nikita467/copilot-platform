import { LINK_TARGET_KINDS, type LinkTargetKind } from "@/modules/knowledge/types";

// Отдельно от query.ts: этот файл нужен и в браузере, а тащить туда Zod незачем.

/** Так в адресе записано «не выбран ни один вид». Без параметра видны все. */
export const NO_KINDS = "none";

/** Адрес графа. Порядок видов постоянный, чтобы у одного фильтра был один адрес. */
export function buildGraphHref(kinds: readonly LinkTargetKind[]): string {
  if (kinds.length === LINK_TARGET_KINDS.length) return "/knowledge?view=graph";
  const value = LINK_TARGET_KINDS.filter((kind) => kinds.includes(kind)).join(",") || NO_KINDS;
  return `/knowledge?view=graph&kinds=${value}`;
}
