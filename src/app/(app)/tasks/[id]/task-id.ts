import { z } from "zod";

const taskIdSchema = z.uuid();

/** id из адреса /tasks/[id]. Адрес может набрать кто угодно: всё, что не uuid, — null. */
export function parseTaskId(raw: string): string | null {
  const result = taskIdSchema.safeParse(raw);
  return result.success ? result.data : null;
}
