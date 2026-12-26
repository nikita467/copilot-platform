import { Suspense } from "react";

import { AgentCardSkeleton } from "@/components/shared/agents/agent-skeletons";
import { sectionMetadata } from "@/components/shared/app-shell/section-metadata";

import { AgentListSection } from "./list-section";

export const metadata = sectionMetadata("agents");

export default function AgentsPage() {
  return (
    <Suspense fallback={<AgentCardSkeleton />}>
      <AgentListSection />
    </Suspense>
  );
}
