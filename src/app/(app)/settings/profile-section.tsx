import type { ReactNode } from "react";

import { NameForm } from "@/components/shared/settings/name-form";
import { ThemePicker } from "@/components/shared/settings/theme-picker";
import { Card, CardContent } from "@/components/ui/card";
import { getCurrentUser } from "@/lib/current-member";
import messages from "@/messages/ru.json";

const t = messages.Settings;

type SettingsCardProps = { id: string; title: string; description: string; children: ReactNode };

function SettingsCard({ id, title, description, children }: SettingsCardProps) {
  return (
    <section aria-labelledby={`${id}-title`}>
      <Card>
        <CardContent className="flex flex-col gap-5">
          <div className="flex flex-col gap-1">
            <h2 id={`${id}-title`} className="text-base font-semibold">
              {title}
            </h2>
            <p id={`${id}-description`} className="text-sm text-muted-foreground">
              {description}
            </p>
          </div>
          {children}
        </CardContent>
      </Card>
    </section>
  );
}

/** Свой профиль: имя и тема меняются, почта и роль — только для сведения. */
export async function ProfileSection() {
  const { name, email, role } = await getCurrentUser();
  return (
    <div className="flex flex-col gap-6">
      <SettingsCard id="profile" title={t.profile.title} description={t.profile.description}>
        <NameForm name={name} />
        <dl className="grid max-w-md gap-x-6 gap-y-1 text-sm sm:grid-cols-[auto_1fr] sm:gap-y-2">
          <dt className="text-muted-foreground">{t.profile.email}</dt>
          <dd className="mb-2 break-all sm:mb-0">{email}</dd>
          <dt className="text-muted-foreground">{t.profile.role}</dt>
          <dd>{messages.Auth.roles[role]}</dd>
        </dl>
      </SettingsCard>
      <SettingsCard id="theme" title={t.theme.title} description={t.theme.description}>
        <ThemePicker />
      </SettingsCard>
    </div>
  );
}
