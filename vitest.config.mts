import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}"],
    // Тесты с настоящей базой запускает отдельная команда pnpm test:db (vitest.db.config.mts).
    exclude: [...configDefaults.exclude, "src/**/*.db.test.ts"],
  },
});
