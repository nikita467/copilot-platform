import type { ReactNode } from "react";

import { currentUserCan } from "@/lib/current-member";
import { logActionError } from "@/lib/log-action-error";
import type { Permission } from "@/modules/auth/permissions";

type RoleGateProps = {
  permission: Permission;
  /** Что показать вместо кнопок, если права нет. */
  fallback?: ReactNode;
  children?: ReactNode;
};

/**
 * Показывает кнопки только тем, чья роль может ими пользоваться. Это удобство, а не защита:
 * само действие проверяет сервис. База не ответила — нет ни кнопок, ни объяснения, но и страница
 * не падает: RoleGate стоит в том числе в шапке.
 */
export async function RoleGate({ permission, fallback = null, children }: RoleGateProps) {
  let allowed: boolean;
  try {
    allowed = await currentUserCan(permission);
  } catch (error) {
    logActionError(error);
    return null;
  }
  return allowed ? children : fallback;
}
