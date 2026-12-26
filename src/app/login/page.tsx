import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { LoginForm } from "@/components/shared/auth/login-form";
import { FormSkeleton } from "@/components/shared/skeletons";
import { Card, CardContent } from "@/components/ui/card";
import { findCurrentUser } from "@/lib/current-member";
import messages from "@/messages/ru.json";
import { CALLBACK_PARAM, safeCallbackPath } from "@/modules/auth/login-path";

const t = messages.Auth;

export const metadata: Metadata = { title: t.title };

type SearchParams = PageProps<"/login">["searchParams"];

/** Кто уже вошёл, сразу идёт дальше. */
async function LoginSection({ searchParams }: { searchParams: SearchParams }) {
  const redirectTo = safeCallbackPath((await searchParams)[CALLBACK_PARAM]);
  if (await findCurrentUser()) redirect(redirectTo);
  return <LoginForm redirectTo={redirectTo} />;
}

/** Страница входа. Вне группы (app): без меню и шапки. */
export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardContent className="flex flex-col gap-6 py-2">
          <div className="flex flex-col gap-1">
            <p className="text-sm font-medium">{messages.Metadata.title}</p>
            <h1 className="text-xl font-semibold text-heading">{t.title}</h1>
            <p className="text-sm text-muted-foreground">{t.description}</p>
          </div>
          <Suspense fallback={<FormSkeleton fields={2} />}>
            <LoginSection searchParams={searchParams} />
          </Suspense>
        </CardContent>
      </Card>
    </main>
  );
}
