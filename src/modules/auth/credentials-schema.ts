import { z } from "zod";

/** Верхняя граница длины пароля: защищает от долгого хеширования огромной строки. */
export const MAX_PASSWORD_LENGTH = 256;

/**
 * Что приходит из формы входа. Почту приводим к виду без пробелов и регистра.
 * Длину пароля снизу не проверяем: при входе подойдёт только верный пароль, а подсказка
 * «слишком короткий» лишь сказала бы, какие пароли точно неверны.
 */
export const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  password: z.string().min(1).max(MAX_PASSWORD_LENGTH),
});

export type Credentials = z.infer<typeof credentialsSchema>;
