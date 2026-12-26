import { connection } from "next/server";
import { Suspense } from "react";

import { UserMenu, UserPanel, type UserSummary } from "@/components/shared/auth/user-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { getCurrentUser } from "@/lib/current-member";
import { logActionError } from "@/lib/log-action-error";

/** null — база не ответила: шапка не должна ронять всю страницу. Без входа — переход на /login. */
async function loadUserSummary(): Promise<UserSummary | null> {
  // Ждём настоящего запроса: кто вошёл, нельзя запечь в страницу при сборке.
  await connection();
  try {
    const { name, email, role } = await getCurrentUser();
    return { name, email, role };
  } catch (error) {
    logActionError(error);
    return null;
  }
}

async function LoadedMenu() {
  return <UserMenu user={await loadUserSummary()} />;
}

async function LoadedPanel() {
  return <UserPanel user={await loadUserSummary()} />;
}

export function CurrentUserMenu() {
  return (
    <Suspense fallback={<Skeleton className="size-8 rounded-full motion-reduce:animate-none" />}>
      <LoadedMenu />
    </Suspense>
  );
}

export function CurrentUserPanel() {
  return (
    <Suspense fallback={null}>
      <LoadedPanel />
    </Suspense>
  );
}
