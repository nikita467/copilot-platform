import { UsersIcon } from "lucide-react";

import { WorkloadCheckButton } from "@/components/shared/agents/workload-check-button";
import { RoleNotice } from "@/components/shared/auth/role-notice";
import { EmptyState } from "@/components/shared/empty-state";
import { TeamLoadBars } from "@/components/shared/team/team-load-bars";
import { TeamLoadTable } from "@/components/shared/team/team-load-table";
import { TeamProposals } from "@/components/shared/team/team-proposals";
import { Card, CardContent } from "@/components/ui/card";
import { currentUserCan } from "@/lib/current-member";
import messages from "@/messages/ru.json";
import { tourBlock } from "@/modules/tour/steps";

import { loadTeam } from "./controller";

const t = messages.Team;

/** Загрузка команды: полосы, предложения агента и те же числа таблицей. */
export async function TeamSection() {
  const { load, proposals } = await loadTeam();
  const canCheck = await currentUserCan("agents.manage");
  if (load.length === 0) {
    return <EmptyState icon={UsersIcon} title={t.emptyTitle} description={t.emptyDescription} />;
  }

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="workload-title" {...tourBlock("workload")}>
        <Card>
          <CardContent className="flex flex-col gap-5">
            <div className="flex flex-col gap-1">
              <h2 id="workload-title" className="text-base font-semibold">
                {t.workload}
              </h2>
              <p className="text-sm text-muted-foreground">{t.workloadNote}</p>
            </div>
            <TeamLoadBars load={load} />
            {canCheck ? (
              <WorkloadCheckButton />
            ) : (
              <RoleNotice text={messages.Agents.workloadCheck.readOnly} />
            )}
          </CardContent>
        </Card>
      </section>
      <TeamProposals proposals={proposals} />
      <section aria-labelledby="workload-table-title" className="flex flex-col gap-3">
        <h2 id="workload-table-title" className="text-base font-semibold">
          {t.tableTitle}
        </h2>
        <TeamLoadTable load={load} />
      </section>
    </div>
  );
}
