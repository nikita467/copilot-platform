import { describe, expect, it } from "vitest";

import { readTestDatabaseTarget } from "@/lib/db/test-env";

const APP_URL = "postgresql://copilot:copilot@localhost:5432/copilot";
const TEST_URL = "postgresql://copilot:copilot@localhost:5432/copilot_test";

describe("readTestDatabaseTarget", () => {
  it("возвращает адрес тестовой базы, её имя и адрес служебной базы", () => {
    expect(readTestDatabaseTarget({ DATABASE_URL: APP_URL, TEST_DATABASE_URL: TEST_URL })).toEqual({
      url: TEST_URL,
      databaseName: "copilot_test",
      maintenanceUrl: "postgresql://copilot:copilot@localhost:5432/postgres",
    });
  });

  it("работает и без DATABASE_URL, как в CI", () => {
    expect(readTestDatabaseTarget({ TEST_DATABASE_URL: TEST_URL }).databaseName).toBe(
      "copilot_test",
    );
  });

  it("подсказывает, что делать, если адреса нет", () => {
    expect(() => readTestDatabaseTarget({})).toThrow(/\.env\.example/);
    expect(() => readTestDatabaseTarget({ TEST_DATABASE_URL: " " })).toThrow(/\.env\.example/);
  });

  it("не принимает адрес другой СУБД", () => {
    expect(() => readTestDatabaseTarget({ TEST_DATABASE_URL: "mysql://localhost/db" })).toThrow(
      /postgres/,
    );
  });

  it("не даёт запустить тесты на рабочей базе", () => {
    expect(() =>
      readTestDatabaseTarget({ DATABASE_URL: APP_URL, TEST_DATABASE_URL: APP_URL }),
    ).toThrow(/ту же базу/);
    // Тот же сервер и база, но записано иначе: другой пользователь, порт по умолчанию.
    expect(() =>
      readTestDatabaseTarget({
        DATABASE_URL: APP_URL,
        TEST_DATABASE_URL: "postgres://other:secret@localhost/copilot",
      }),
    ).toThrow(/ту же базу/);
  });

  it("не принимает имя базы, которое нельзя безопасно вставить в CREATE DATABASE", () => {
    for (const name of ["", "Copilot", "copilot-test", "copilot%3Bdrop"]) {
      expect(() =>
        readTestDatabaseTarget({ TEST_DATABASE_URL: `postgres://localhost:5432/${name}` }),
      ).toThrow(/Имя тестовой базы/);
    }
  });
});
