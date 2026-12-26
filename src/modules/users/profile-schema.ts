import { z } from "zod";

import { THEMES } from "@/lib/theme";

export const NAME_MAX_LENGTH = 60;

/** Коды ошибок имени: тексты лежат в словаре. */
export type NameError = "required" | "tooLong" | "invalid" | "taken";

/**
 * Имя: лишние пробелы убираем, «й» из двух символов считаем одной буквой. Скрытые символы
 * запрещены: с ними два разных имени выглядели бы на экране одинаково.
 */
export const nameSchema = z
  .string()
  .transform((value) => value.normalize("NFC").trim().replace(/\s+/gu, " "))
  .pipe(
    z
      .string()
      .min(1, { error: "required" satisfies NameError, abort: true })
      .max(NAME_MAX_LENGTH, { error: "tooLong" satisfies NameError, abort: true })
      .regex(/^(?=.*\p{L})\P{C}+$/u, { error: "invalid" satisfies NameError }),
  );

export const themeSchema = z.enum(THEMES);
