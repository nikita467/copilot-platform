import type { AppRole } from "@/modules/users/schema";

/**
 * Матрица прав (ADR 0012). Читать могут все роли, поэтому чтения здесь нет.
 * Свои уведомления отмечает прочитанными любой: сервис и так даёт трогать только свои.
 */
const ALLOWED_ROLES = {
  "tasks.edit": ["owner", "member"],
  "knowledge.edit": ["owner", "member"],
  // Отметка «Проверено» у записи (ADR 0026).
  "knowledge.review": ["owner"],
  "rooms.edit": ["owner", "member"],
  // Спринты (ADR 0022): задачи в них добавляет вся команда, а создаёт, правит и закрывает владелец.
  "sprints.plan": ["owner", "member"],
  "sprints.manage": ["owner"],
  "aiServices.run": ["owner", "member"],
  "proposals.decide": ["owner", "member"],
  "reports.export": ["owner", "member"],
  "agents.manage": ["owner"],
  "team.manage": ["owner"],
  // Экскурсия «Покажи за 2 минуты»: ничего не меняет, но её тексты написаны для владельца (ADR 0017).
  "tour.start": ["owner"],
  // Своё имя и тема. Чужие записи сервис не тронет: он берёт человека из Actor, а не из формы.
  "profile.edit": ["owner", "member", "viewer"],
} as const satisfies Record<string, readonly AppRole[]>;

export type Permission = keyof typeof ALLOWED_ROLES;

export const PERMISSIONS = Object.keys(ALLOWED_ROLES) as Permission[];

/** Кто действует: участник команды (он попадёт в журнал) и его роль в приложении. */
export type Actor = { memberId: string; role: AppRole };

/**
 * Отказ по роли там, где у сервиса уже есть свой «forbidden» с другим смыслом
 * (в комнатах это «не ведущий» или «не участник»): человеку нужны разные объяснения.
 */
export const ROLE_FORBIDDEN = "role_forbidden";
export type RoleForbidden = typeof ROLE_FORBIDDEN;

export function can(role: AppRole, permission: Permission): boolean {
  return (ALLOWED_ROLES[permission] as readonly AppRole[]).includes(role);
}
