import { describe, expect, it } from "vitest";

import { verifyPassword } from "@/modules/auth/password";
import { DEMO_TEAM } from "@/seed/demo-data";
import { DEMO_USERS, MIN_DEMO_PASSWORD_LENGTH, readDemoPassword } from "@/seed/demo-users";
import { buildMemberRows, buildUserRows } from "@/seed/seed";
import { hashForTests } from "@/seed/test-seed";

describe("readDemoPassword", () => {
  it("возвращает пароль как есть", () => {
    const password = "x".repeat(MIN_DEMO_PASSWORD_LENGTH);
    expect(readDemoPassword({ DEMO_PASSWORD: password })).toBe(password);
  });

  it("без пароля или из одних пробелов — понятная ошибка про .env.local", () => {
    expect(() => readDemoPassword({})).toThrow(/DEMO_PASSWORD.*\.env\.local/);
    expect(() => readDemoPassword({ DEMO_PASSWORD: "   " })).toThrow(/DEMO_PASSWORD/);
  });

  it("слишком короткий пароль не принимает", () => {
    const short = "x".repeat(MIN_DEMO_PASSWORD_LENGTH - 1);
    expect(() => readDemoPassword({ DEMO_PASSWORD: short })).toThrow(/не меньше 12/);
  });
});

describe("демо-пользователи", () => {
  it("по одному на каждого участника команды, почты разные", () => {
    expect(DEMO_USERS.map((user) => user.memberId).sort()).toEqual(
      DEMO_TEAM.map((member) => member.id).sort(),
    );
    expect(new Set(DEMO_USERS.map((user) => user.email)).size).toBe(DEMO_USERS.length);
  });

  it("роли: Никита — владелец, Денис — наблюдатель, остальные — участники", () => {
    expect(Object.fromEntries(DEMO_USERS.map((user) => [user.name, user.appRole]))).toEqual({
      Никита: "owner",
      Алина: "member",
      Артём: "member",
      Мария: "member",
      Денис: "viewer",
    });
  });

  it("участник команды ссылается на своего пользователя", () => {
    for (const row of buildMemberRows()) {
      const user = DEMO_USERS.find((candidate) => candidate.memberId === row.id);
      expect(row.userId).toBe(user?.id);
    }
  });

  it("в строках для базы только хеш, у каждого своя соль, и пароль к нему подходит", async () => {
    const password = "общий демо-пароль";
    const rows = await buildUserRows(password, hashForTests);

    expect(rows).toHaveLength(DEMO_USERS.length);
    expect(new Set(rows.map((row) => row.passwordHash)).size).toBe(rows.length);
    for (const row of rows) {
      expect(row).not.toHaveProperty("memberId");
      expect(row.passwordHash).not.toContain(password);
      expect(await verifyPassword(password, row.passwordHash ?? "")).toBe(true);
    }
  });
});
