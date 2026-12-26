import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { closeDb, getDb } from "@/lib/db/client";
import { loadLocalEnv } from "@/lib/db/load-env";
import { getActiveUser, verifyCredentials } from "@/modules/auth/service";
import { teamMembers } from "@/modules/team/schema";
import { users } from "@/modules/users/schema";
import { MEMBER_IDS } from "@/seed/demo-data";
import { DEMO_USERS, USER_IDS } from "@/seed/demo-users";
import { seedDemoData } from "@/seed/seed";
import { hashForTests, seedDemoDataForTests, TEST_DEMO_PASSWORD } from "@/seed/test-seed";

// Работает с настоящей базой: pnpm test:db. Демо-пользователи, хеши и вход по паролю.

loadLocalEnv();

beforeAll(async () => {
  await seedDemoDataForTests(getDb(), new Date());
});

afterAll(async () => {
  // Возвращаем тестовый пароль: следующие файлы тестов могут на него рассчитывать.
  await seedDemoDataForTests(getDb(), new Date());
  await closeDb();
});

describe("демо-пользователи в базе", () => {
  it("у каждого участника команды свой пользователь с ролью из DEMO_USERS", async () => {
    const rows = await getDb()
      .select({ memberId: teamMembers.id, userId: users.id, role: users.appRole })
      .from(teamMembers)
      .innerJoin(users, eq(users.id, teamMembers.userId))
      .where(inArray(teamMembers.id, Object.values(MEMBER_IDS)));

    expect(rows).toHaveLength(DEMO_USERS.length);
    expect(rows).toEqual(
      expect.arrayContaining(
        DEMO_USERS.map(({ id, memberId, appRole }) => ({ memberId, userId: id, role: appRole })),
      ),
    );
  });

  it("в базе только хеши scrypt, у всех разные, пароля в открытом виде нет", async () => {
    const rows = await getDb()
      .select({ hash: users.passwordHash })
      .from(users)
      .where(inArray(users.id, Object.values(USER_IDS)));
    const hashes = rows.map(({ hash }) => hash ?? "");

    expect(hashes.every((hash) => hash.startsWith("scrypt$"))).toBe(true);
    expect(hashes.some((hash) => hash.includes(TEST_DEMO_PASSWORD))).toBe(false);
    expect(new Set(hashes).size).toBe(hashes.length);
  });
});

describe("verifyCredentials с настоящей базой", () => {
  it("пускает по почте в любом регистре и общему паролю, возвращает участника и роль", async () => {
    const user = await verifyCredentials({
      email: "Denis@Kvarta.Example",
      password: TEST_DEMO_PASSWORD,
    });
    expect(user).toEqual({
      userId: USER_IDS.denis,
      memberId: MEMBER_IDS.denis,
      name: "Денис",
      email: "denis@kvarta.example",
      role: "viewer",
    });
  });

  it("getActiveUser: человек по id из сессии, без хеша пароля", async () => {
    await expect(getActiveUser(USER_IDS.denis)).resolves.toEqual({
      userId: USER_IDS.denis,
      memberId: MEMBER_IDS.denis,
      name: "Денис",
      email: "denis@kvarta.example",
      role: "viewer",
      theme: null,
    });
    await expect(getActiveUser(crypto.randomUUID())).resolves.toBeNull();
  });

  it("не пускает с неверным паролем", async () => {
    await expect(
      verifyCredentials({ email: "nikita@kvarta.example", password: `${TEST_DEMO_PASSWORD}x` }),
    ).resolves.toBeNull();
  });

  it("не пускает, если участник команды помечен удалённым", async () => {
    const db = getDb();
    await db
      .update(teamMembers)
      .set({ deletedAt: new Date() })
      .where(eq(teamMembers.id, MEMBER_IDS.maria));

    await expect(
      verifyCredentials({ email: "maria@kvarta.example", password: TEST_DEMO_PASSWORD }),
    ).resolves.toBeNull();
    // И тот, кто вошёл раньше, теряет доступ сразу.
    await expect(getActiveUser(USER_IDS.maria)).resolves.toBeNull();

    // seed снимает пометку «удалён» — Мария снова может войти.
    await seedDemoDataForTests(db, new Date());
    await expect(
      verifyCredentials({ email: "maria@kvarta.example", password: TEST_DEMO_PASSWORD }),
    ).resolves.not.toBeNull();
  });

  it("повторный seed с новым паролем: старый перестаёт подходить, новый подходит", async () => {
    const newPassword = `${TEST_DEMO_PASSWORD}-new`;
    await seedDemoData(getDb(), new Date(), { demoPassword: newPassword, hash: hashForTests });

    await expect(
      verifyCredentials({ email: "alina@kvarta.example", password: TEST_DEMO_PASSWORD }),
    ).resolves.toBeNull();
    await expect(
      verifyCredentials({ email: "alina@kvarta.example", password: newPassword }),
    ).resolves.toMatchObject({ memberId: MEMBER_IDS.alina, role: "member" });
  });
});
