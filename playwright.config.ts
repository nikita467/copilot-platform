import { randomBytes } from "node:crypto";

import { defineConfig, devices } from "@playwright/test";

import { readE2eDatabaseTarget } from "@/lib/db/e2e-env";
import { loadLocalEnv } from "@/lib/db/load-env";

// Сквозные тесты: pnpm test:e2e. Нужна запущенная база (pnpm db:up).
// Приложение работает собранным, на своём порту и со своей базой: pnpm dev и рабочие данные не трогаем.

const PORT = 3100;
const BASE_URL = `http://localhost:${PORT}`;
const TOUR_TESTS = "**/tour.spec.ts";

loadLocalEnv();

// Пароль и ключ новые на каждый запуск, поэтому в репозитории их нет. Файл читают и главный процесс,
// и процессы с тестами: они получают переменные главного, поэтому заданное не меняем.
process.env.E2E_PASSWORD ??= randomBytes(18).toString("base64url");
process.env.E2E_AUTH_SECRET ??= randomBytes(32).toString("base64");

export default defineConfig({
  testDir: "./tests/e2e",
  outputDir: "./test-results",
  globalSetup: "./tests/e2e/support/global-setup.ts",
  fullyParallel: true,
  // Каждый процесс — отдельный браузер; больше двух заметно нагружают компьютер.
  workers: 2,
  // Повтор только на GitHub: дома сразу видно, что тест нестабилен.
  retries: process.env.CI ? 1 : 0,
  forbidOnly: Boolean(process.env.CI),
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: BASE_URL,
    locale: "ru-RU",
    timezoneId: "Europe/Moscow",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "chromium", testIgnore: TOUR_TESTS, use: { ...devices["Desktop Chrome"] } },
    // После остальных: экскурсия сверяет всю базу до и после, соседние тесты её бы меняли.
    {
      name: "tour",
      testMatch: TOUR_TESTS,
      dependencies: ["chromium"],
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: `node node_modules/next/dist/bin/next start -p ${PORT}`,
    url: `${BASE_URL}/login`,
    // Чужой сервер на этом порту работал бы с другой базой.
    reuseExistingServer: false,
    timeout: 60_000,
    env: {
      DATABASE_URL: readE2eDatabaseTarget().url,
      NEXTAUTH_SECRET: process.env.E2E_AUTH_SECRET,
      NEXTAUTH_URL: BASE_URL,
    },
  },
});
