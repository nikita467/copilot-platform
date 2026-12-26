"use client";

import { LogOutIcon, SettingsIcon, UserIcon } from "lucide-react";
import Link from "next/link";

import { useLogout } from "@/components/shared/auth/use-logout";
import { UserAvatar } from "@/components/shared/user-avatar/user-avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { fillTemplate } from "@/lib/fill-template";
import messages from "@/messages/ru.json";

const t = messages.Auth;

/** Что шапка показывает о вошедшем человеке. */
export type UserSummary = { name: string; email: string; role: keyof typeof t.roles };

function logoutLabel(status: ReturnType<typeof useLogout>["status"]): string {
  return status === "pending" ? t.loggingOut : t.logout;
}

/** Аватар в шапке: кто вошёл и «Выйти». user = null — имя не загрузилось, но выйти можно. */
export function UserMenu({ user }: { user: UserSummary | null }) {
  const { status, logout } = useLogout();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={user ? fillTemplate(t.userMenu, { name: user.name }) : t.userMenuUnknown}
        render={<Button type="button" variant="ghost" size="icon" className="rounded-full" />}
      >
        {user ? <UserAvatar name={user.name} /> : <UserIcon aria-hidden />}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-auto min-w-52">
        {user && (
          <>
            <DropdownMenuGroup>
              <DropdownMenuLabel className="flex flex-col gap-1">
                <span className="text-sm text-foreground">{user.name}</span>
                <span>{user.email}</span>
                <span>{t.roles[user.role]}</span>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuItem render={<Link href="/settings" />}>
          <SettingsIcon aria-hidden />
          {t.settings}
        </DropdownMenuItem>
        {/* Меню не закрываем: в нём видно «Выходим…» или ошибку. */}
        <DropdownMenuItem
          closeOnClick={false}
          disabled={status === "pending"}
          onClick={() => void logout()}
        >
          <LogOutIcon aria-hidden />
          {logoutLabel(status)}
        </DropdownMenuItem>
        {status === "error" && (
          <p role="alert" className="px-1.5 py-1 text-sm text-destructive">
            {t.logoutError}
          </p>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** То же для телефона: в шапке места нет, поэтому блок стоит внизу выдвижного меню. */
export function UserPanel({ user }: { user: UserSummary | null }) {
  const { status, logout } = useLogout();

  return (
    <div className="flex flex-col gap-3 border-t border-sidebar-border p-4">
      {user && (
        <div className="flex flex-col gap-1 text-sm">
          <span className="font-medium">{user.name}</span>
          <span className="break-all">{user.email}</span>
          <span>{t.roles[user.role]}</span>
        </div>
      )}
      <Button
        type="button"
        variant="outline"
        disabled={status === "pending"}
        onClick={() => void logout()}
      >
        <LogOutIcon aria-hidden data-icon="inline-start" />
        {logoutLabel(status)}
      </Button>
      {status === "error" && (
        <p role="alert" className="text-sm text-destructive">
          {t.logoutError}
        </p>
      )}
    </div>
  );
}
