import { UsersIcon } from "lucide-react";
import Link from "next/link";

import { EmptyState } from "@/components/shared/empty-state";
import { TeamLoadBars } from "@/components/shared/team/team-load-bars";
import { TeamLoadTable } from "@/components/shared/team/team-load-table";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import messages from "@/messages/ru.json";
import { tourBlock } from "@/modules/tour/steps";

import { loadWorkload } from "./controller";

const t = messages.Team;

/** Блок «Загрузка команды»: полосы, а для скринридера — таблица с теми же числами. */
export async function WorkloadSection() {
  const load = await loadWorkload();
  if (load.length === 0) {
    return <EmptyState icon={UsersIcon} title={t.emptyTitle} description={t.emptyDescription} />;
  }

  return (
    <section aria-labelledby="workload-title" {...tourBlock("workload")}>
      <Card>
        {/* relative: скрытая таблица позиционируется внутри карточки и не растягивает страницу. */}
        <CardContent className="relative flex flex-col gap-5">
          <div className="flex flex-col gap-1">
            <h2 id="workload-title" className="text-base font-semibold">
              {t.workload}
            </h2>
            <p className="text-sm text-muted-foreground">{t.workloadNote}</p>
          </div>
          <TeamLoadBars load={load} />
          <TeamLoadTable load={load} screenReaderOnly />
          <Link
            href="/team"
            className={buttonVariants({ variant: "outline", className: "self-start" })}
          >
            {t.details}
          </Link>
        </CardContent>
      </Card>
    </section>
  );
}
