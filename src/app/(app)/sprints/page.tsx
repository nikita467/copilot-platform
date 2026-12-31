import { Suspense } from "react";

import { sectionMetadata } from "@/components/shared/app-shell/section-metadata";
import { RoleGate } from "@/components/shared/auth/role-gate";
import { RoleNotice } from "@/components/shared/auth/role-notice";
import { ListSkeleton } from "@/components/shared/skeletons";
import { NewSprintButton } from "@/components/shared/sprints/new-sprint-button";
import { Skeleton } from "@/components/ui/skeleton";

import { SprintsListSection } from "./list-section";

export const metadata = sectionMetadata("sprints");

/** Сколько строк у скелетона: текущий спринт и пара соседних. */
const SKELETON_ROWS = 3;

export default function SprintsPage() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-end">
        <Suspense fallback={<Skeleton className="h-8 w-40 motion-reduce:animate-none" />}>
          {/* Участник спринты не создаёт, но задачи в них добавляет: «только просмотр» — не про него. */}
          <RoleGate
            permission="sprints.manage"
            fallback={<RoleGate permission="sprints.plan" fallback={<RoleNotice />} />}
          >
            <NewSprintButton />
          </RoleGate>
        </Suspense>
      </div>
      <Suspense fallback={<ListSkeleton rows={SKELETON_ROWS} />}>
        <SprintsListSection />
      </Suspense>
    </div>
  );
}
