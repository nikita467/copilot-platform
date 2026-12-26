import { expect, it } from "vitest";

import { E2E_DATABASE_NAME, readE2eDatabaseTarget } from "@/lib/db/e2e-env";

const SERVER = "postgresql://copilot:copilot@localhost:5432";

it("берёт сервер из TEST_DATABASE_URL, а имя базы — своё", () => {
  const target = readE2eDatabaseTarget({
    DATABASE_URL: `${SERVER}/copilot`,
    TEST_DATABASE_URL: `${SERVER}/copilot_test`,
  });
  expect(target.databaseName).toBe(E2E_DATABASE_NAME);
  expect(target.url).toBe(`${SERVER}/${E2E_DATABASE_NAME}`);
});

it("останавливается, если рабочая база называется так же: её бы удалили", () => {
  const env = {
    DATABASE_URL: `${SERVER}/${E2E_DATABASE_NAME}`,
    TEST_DATABASE_URL: `${SERVER}/copilot_test`,
  };
  expect(() => readE2eDatabaseTarget(env)).toThrow(/ту же базу/);
});

it("без TEST_DATABASE_URL подсказывает, что добавить", () => {
  expect(() => readE2eDatabaseTarget({})).toThrow(/TEST_DATABASE_URL/);
});
