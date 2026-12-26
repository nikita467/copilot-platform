import { z } from "zod";

import { MAX_WEEKLY_CAPACITY_HOURS } from "@/modules/team/schema";
import { APP_ROLES } from "@/modules/users/types";

/**
 * Что владелец меняет у участника. Поле, которого нет, остаётся как было: форма присылает только
 * изменённое, чтобы не вернуть старое значение, если рядом работает другой владелец.
 */
export const memberUpdateSchema = z.object({
  appRole: z.enum(APP_ROLES).optional(),
  weeklyCapacityHours: z
    .string()
    .trim()
    .regex(/^\d{1,3}$/)
    .transform(Number)
    .pipe(z.number().max(MAX_WEEKLY_CAPACITY_HOURS))
    .optional(),
});

export type MemberUpdate = z.infer<typeof memberUpdateSchema>;
