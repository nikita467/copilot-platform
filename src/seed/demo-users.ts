import type { AppRole } from "@/modules/users/schema";
import { MEMBER_IDS } from "@/seed/demo-data";

/*
 * Учётные записи демо-команды. Пароль у всех один — DEMO_PASSWORD из .env.local;
 * в репозитории его нет, в базу попадает только хеш (ADR 0012). Почты на домене .example:
 * он зарезервирован для примеров, письма туда не уходят.
 */

const user = (n: number) => `c0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

export const USER_IDS = {
  nikita: user(1),
  alina: user(2),
  artem: user(3),
  maria: user(4),
  denis: user(5),
} as const;

export type DemoUser = {
  id: string;
  memberId: string;
  name: string;
  email: string;
  appRole: AppRole;
};

// Видны все три роли: владелец, участники и наблюдатель.
export const DEMO_USERS: DemoUser[] = [
  {
    id: USER_IDS.nikita,
    memberId: MEMBER_IDS.nikita,
    name: "Никита",
    email: "nikita@kvarta.example",
    appRole: "owner",
  },
  {
    id: USER_IDS.alina,
    memberId: MEMBER_IDS.alina,
    name: "Алина",
    email: "alina@kvarta.example",
    appRole: "member",
  },
  {
    id: USER_IDS.artem,
    memberId: MEMBER_IDS.artem,
    name: "Артём",
    email: "artem@kvarta.example",
    appRole: "member",
  },
  {
    id: USER_IDS.maria,
    memberId: MEMBER_IDS.maria,
    name: "Мария",
    email: "maria@kvarta.example",
    appRole: "member",
  },
  {
    id: USER_IDS.denis,
    memberId: MEMBER_IDS.denis,
    name: "Денис",
    email: "denis@kvarta.example",
    appRole: "viewer",
  },
];

/** Короче — легко подобрать, даже для демо. */
export const MIN_DEMO_PASSWORD_LENGTH = 12;

/** Достаёт DEMO_PASSWORD из окружения. Принимает env параметром, чтобы функцию было легко проверить. */
export function readDemoPassword(env: Record<string, string | undefined> = process.env): string {
  const password = env.DEMO_PASSWORD ?? "";
  if (password.trim() === "") {
    throw new Error(
      "Не задан DEMO_PASSWORD — впиши в .env.local общий пароль демо-пользователей (см. .env.example)",
    );
  }
  if (password.length < MIN_DEMO_PASSWORD_LENGTH) {
    throw new Error(
      `DEMO_PASSWORD слишком короткий: нужно не меньше ${MIN_DEMO_PASSWORD_LENGTH} символов`,
    );
  }
  return password;
}
