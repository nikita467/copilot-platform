import { expect, it } from "vitest";

import { can, PERMISSIONS, type Permission } from "@/modules/auth/permissions";
import type { AppRole } from "@/modules/users/schema";

// Вся матрица целиком: новое право или новая роль без решения здесь уронят тест.
const EXPECTED: Record<Permission, Record<AppRole, boolean>> = {
  "tasks.edit": { owner: true, member: true, viewer: false },
  "knowledge.edit": { owner: true, member: true, viewer: false },
  "knowledge.review": { owner: true, member: false, viewer: false },
  "rooms.edit": { owner: true, member: true, viewer: false },
  "sprints.plan": { owner: true, member: true, viewer: false },
  "sprints.manage": { owner: true, member: false, viewer: false },
  "aiServices.run": { owner: true, member: true, viewer: false },
  "proposals.decide": { owner: true, member: true, viewer: false },
  "reports.export": { owner: true, member: true, viewer: false },
  "agents.manage": { owner: true, member: false, viewer: false },
  "team.manage": { owner: true, member: false, viewer: false },
  "tour.start": { owner: true, member: false, viewer: false },
  "profile.edit": { owner: true, member: true, viewer: true },
};

it("матрица прав совпадает с ADR 0012", () => {
  expect([...PERMISSIONS].sort()).toEqual(Object.keys(EXPECTED).sort());
  for (const permission of PERMISSIONS) {
    for (const [role, allowed] of Object.entries(EXPECTED[permission])) {
      expect(can(role as AppRole, permission), `${role} → ${permission}`).toBe(allowed);
    }
  }
});

it("наблюдатель меняет только свой профиль", () => {
  expect(PERMISSIONS.filter((permission) => can("viewer", permission))).toEqual(["profile.edit"]);
});
