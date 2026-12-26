import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    /** В сессии только id: остальное читаем из базы (getCurrentUser). */
    user?: DefaultSession["user"] & { id?: string };
  }
}
