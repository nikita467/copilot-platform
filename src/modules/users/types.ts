/**
 * Роли в приложении. Из этого списка строится enum app_role в schema.ts.
 * Файл нарочно без импортов базы: его используют компоненты в браузере.
 */
export const APP_ROLES = ["owner", "member", "viewer"] as const;
export type AppRole = (typeof APP_ROLES)[number];
