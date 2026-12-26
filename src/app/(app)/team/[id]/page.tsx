import { ArrowLeftIcon, ListTodoIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { EmptyState } from "@/components/shared/empty-state";
import { describeHours, getScaleMax, LoadBar } from "@/components/shared/team/load-bar";
import { LoadLevelBadge } from "@/components/shared/team/load-level-badge";
import { MemberTasksTable } from "@/components/shared/team/member-tasks-table";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatHours, formatPercent } from "@/lib/format";
import messages from "@/messages/ru.json";
import { getLoadLevel } from "@/modules/team/load";
import type { MemberWorkload } from "@/modules/team/service";

import { loadMember } from "../controller";

const t = messages.Team;

type MemberPageProps = PageProps<"/team/[id]">;

/** Заголовок вкладки — имя участника. */
export async function generateMetadata({ params }: MemberPageProps): Promise<Metadata> {
  const { load } = await loadMember((await params).id);
  return { title: load.fullName };
}

/** Страница участника: нагрузка, свободные часы и незавершённые задачи. */
export default async function MemberPage({ params }: MemberPageProps) {
  const { load, remainingHours, tasks } = await loadMember((await params).id);

  return (
    <div className="flex flex-col gap-6">
      <Link href="/team" className={buttonVariants({ variant: "ghost", className: "self-start" })}>
        <ArrowLeftIcon aria-hidden data-icon="inline-start" />
        {t.backToTeam}
      </Link>
      <MemberSummary load={load} remainingHours={remainingHours} />
      {tasks.length === 0 ? (
        <EmptyState icon={ListTodoIcon} title={t.noTasksTitle} description={t.noTasksDescription} />
      ) : (
        <section aria-labelledby="member-tasks" className="flex flex-col gap-3">
          <h2 id="member-tasks" className="text-base font-semibold">
            {t.tasks}
          </h2>
          <MemberTasksTable load={load} tasks={tasks} />
        </section>
      )}
    </div>
  );
}

function MemberSummary({ load, remainingHours }: Omit<MemberWorkload, "tasks">) {
  return (
    <section aria-labelledby="member-name">
      <Card>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <h2 id="member-name" className="text-xl font-semibold">
              {load.fullName}
            </h2>
            <LoadLevelBadge level={getLoadLevel(load)} />
          </div>
          <LoadBar member={load} scaleMax={getScaleMax([load])} />
          <dl className="flex flex-wrap gap-x-8 gap-y-3 text-sm">
            <Fact label={t.columns.percent} value={formatPercent(load.percent)} />
            <Fact label={t.columns.busy} value={describeHours(load)} />
            <Fact label={t.remaining} value={formatHours(remainingHours)} />
          </dl>
        </CardContent>
      </Card>
    </section>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-lg font-semibold text-heading tabular-nums">{value}</dd>
    </div>
  );
}
