import { defineConfig } from "vitest/config";

// Тесты с настоящей базой: pnpm test:db. Нужна запущенная база (pnpm db:up).
// Они работают в отдельной базе из TEST_DATABASE_URL, а не в рабочей: перезаписывают демо-данные
// и оставляют записи в журнале, который нельзя чистить (ADR 0004).
export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    environment: "node",
    include: ["src/**/*.db.test.ts"],
    // Создаёт тестовую базу, если её нет, накатывает миграции и переключает тесты на неё.
    globalSetup: ["./src/lib/db/test-db.setup.ts"],
    // Файлы работают с одной базой — запускаем по очереди, чтобы они не мешали друг другу.
    fileParallelism: false,
  },
});
