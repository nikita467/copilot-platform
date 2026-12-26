import { describe, expect, it } from "vitest";

import { readDatabaseUrl } from "@/lib/db/env";

describe("readDatabaseUrl", () => {
  it("возвращает адрес PostgreSQL", () => {
    const url = "postgresql://copilot:copilot@localhost:5432/copilot";
    expect(readDatabaseUrl({ DATABASE_URL: url })).toBe(url);
    expect(readDatabaseUrl({ DATABASE_URL: "postgres://localhost/db" })).toBe(
      "postgres://localhost/db",
    );
  });

  it("подсказывает, что делать, если адреса нет", () => {
    expect(() => readDatabaseUrl({})).toThrow(/\.env\.example/);
    expect(() => readDatabaseUrl({ DATABASE_URL: "  " })).toThrow(/\.env\.example/);
  });

  it("не принимает адрес другой базы", () => {
    expect(() => readDatabaseUrl({ DATABASE_URL: "mysql://localhost/db" })).toThrow(/postgres/);
  });
});
