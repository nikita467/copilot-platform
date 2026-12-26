import { z } from "zod";

/** id из адреса /team/[id]. Адрес может набрать кто угодно: всё, что не uuid, — null. */
export function parseMemberId(raw: unknown): string | null {
  const result = z.uuid().safeParse(raw);
  return result.success ? result.data : null;
}
