import { UsersIcon } from "lucide-react";

import { RoleNotice } from "@/components/shared/auth/role-notice";
import { EmptyState } from "@/components/shared/empty-state";
import { MemberForm } from "@/components/shared/settings/member-form";
import { UserAvatar } from "@/components/shared/user-avatar/user-avatar";
import { Card, CardContent } from "@/components/ui/card";
import { fillTemplate } from "@/lib/fill-template";
import messages from "@/messages/ru.json";
import { MAX_WEEKLY_CAPACITY_HOURS } from "@/modules/team/schema";

import { loadTeamSettings } from "./controller";

const t = messages.Settings.team;

/** Состав команды. Формы — только тем, кто может ею управлять, остальным — просмотр. */
export async function TeamSettingsSection() {
  const { members, canManage } = await loadTeamSettings();
  if (members.length === 0) {
    return (
      <EmptyState
        icon={UsersIcon}
        title={messages.Team.emptyTitle}
        description={t.emptyDescription}
      />
    );
  }

  return (
    <section aria-labelledby="team-settings-title">
      <Card>
        <CardContent className="flex flex-col gap-5">
          <div className="flex flex-col gap-1">
            <h2 id="team-settings-title" className="text-base font-semibold">
              {t.title}
            </h2>
            <p className="text-sm text-muted-foreground">
              {canManage ? t.description : t.descriptionReadOnly}
            </p>
          </div>
          {!canManage && <RoleNotice text={t.readOnly} />}
          <ul className="flex flex-col divide-y">
            {members.map((member) => (
              <li
                key={member.id}
                aria-labelledby={`member-${member.id}`}
                className="flex flex-col gap-4 py-4 first:pt-0 last:pb-0"
              >
                <div className="flex items-center gap-3">
                  <UserAvatar name={member.fullName} />
                  <div className="flex min-w-0 flex-col">
                    <h3 id={`member-${member.id}`} className="text-sm font-medium break-words">
                      {member.fullName}
                      {member.isSelf && ` ${t.you}`}
                    </h3>
                    <p className="text-sm text-muted-foreground">{t.positions[member.position]}</p>
                  </div>
                  {!canManage && (
                    <p className="ml-auto text-sm whitespace-nowrap tabular-nums">
                      {fillTemplate(t.hoursValue, { hours: member.weeklyCapacityHours })}
                    </p>
                  )}
                </div>
                {canManage && <MemberForm member={member} maxHours={MAX_WEEKLY_CAPACITY_HOURS} />}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </section>
  );
}
