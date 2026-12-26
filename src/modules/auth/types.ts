import type { Theme } from "@/lib/theme";
import type { AppRole } from "@/modules/users/schema";

/** Кто вошёл: пользователь, его участник команды и роль в приложении. Хеша пароля здесь нет. */
export type AuthenticatedUser = {
  userId: string;
  memberId: string;
  name: string;
  email: string;
  role: AppRole;
};

/** Человек из сессии. theme: null — тему ещё не выбирал. */
export type CurrentUser = AuthenticatedUser & { theme: Theme | null };
