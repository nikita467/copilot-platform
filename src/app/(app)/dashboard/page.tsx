import { FileTextIcon } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { sectionMetadata } from "@/components/shared/app-shell/section-metadata";
import { AskAssistantButton } from "@/components/shared/assistant/assistant-button";
import { RoleGate } from "@/components/shared/auth/role-gate";
import { REPORT_PATH } from "@/components/shared/reports/report-path";
import { CardSkeleton } from "@/components/shared/skeletons";
import { StartTourButton } from "@/components/shared/tour/start-tour-button";
import { buttonVariants } from "@/components/ui/button";
import messages from "@/messages/ru.json";

import { ConversionSection } from "./conversion-section";
import { WorkloadSection } from "./workload-section";

export const metadata = sectionMetadata("dashboard");

export default function DashboardPage() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap justify-end gap-2">
        <Suspense fallback={null}>
          <RoleGate permission="tour.start">
            <StartTourButton />
          </RoleGate>
        </Suspense>
        <Link href={REPORT_PATH} className={buttonVariants({ variant: "outline" })}>
          <FileTextIcon aria-hidden data-icon="inline-start" />
          {messages.Report.open}
        </Link>
        <AskAssistantButton />
      </div>
      <Suspense fallback={<ConversionSkeleton />}>
        <ConversionSection />
      </Suspense>
      <Suspense fallback={<CardSkeleton className="h-96" />}>
        <WorkloadSection />
      </Suspense>
    </div>
  );
}

/** Та же сетка, что и у карточки, чтобы страница не прыгала. */
function ConversionSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      <CardSkeleton className="h-40" />
    </div>
  );
}
