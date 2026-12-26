import { unstable_rethrow } from "next/navigation";

/**
 * Для catch в контроллерах: пишет ошибку в лог сервера. Переход на страницу входа — тоже
 * исключение, но не сбой: его пропускаем дальше, иначе вместо входа человек увидел бы
 * «Не удалось сохранить».
 */
export function logActionError(error: unknown): void {
  unstable_rethrow(error);
  console.error(error);
}
