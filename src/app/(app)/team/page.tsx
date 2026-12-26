import { Suspense } from "react";

import { sectionMetadata } from "@/components/shared/app-shell/section-metadata";
import { CardSkeleton, ListSkeleton } from "@/components/shared/skeletons";

import { TeamSection } from "./team-section";

export const metadata = sectionMetadata("team");

export default function TeamPage() {
  return (
    <Suspense fallback={<TeamSkeleton />}>
      <TeamSection />
    </Suspense>
  );
}

/** По форме как сама страница, чтобы она не прыгала. */
function TeamSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <CardSkeleton className="h-96" />
      <ListSkeleton rows={5} />
    </div>
  );
}
