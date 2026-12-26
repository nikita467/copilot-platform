import { existsSync } from "node:fs";

/**
 * Читает переменные из .env.local, а если его нет — из .env.
 * Нужно скриптам вне Next.js (drizzle-kit, seed): Next.js читает эти файлы сам, они — нет.
 * Уже заданные переменные (например, в CI) не перезаписываются.
 */
export function loadLocalEnv(): void {
  for (const file of [".env.local", ".env"]) {
    if (existsSync(file)) {
      process.loadEnvFile(file);
      return;
    }
  }
}
