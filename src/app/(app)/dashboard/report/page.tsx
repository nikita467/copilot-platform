import { ArrowLeftIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { CardSkeleton, ListSkeleton } from "@/components/shared/skeletons";
import { buttonVariants } from "@/components/ui/button";
import messages from "@/messages/ru.json";

import { WeeklyReportSection } from "./weekly-report-section";

const t = messages.Report;

export const metadata: Metadata = { title: t.pageTitle };

export default function WeeklyReportPage() {
  return (
    <div className="flex flex-col gap-4">
      <Link
        href="/dashboard"
        className={buttonVariants({ variant: "ghost", className: "self-start" })}
      >
        <ArrowLeftIcon aria-hidden data-icon="inline-start" />
        {t.back}
      </Link>
      <Suspense fallback={<ReportSkeleton />}>
        <WeeklyReportSection />
      </Suspense>
    </div>
  );
}

/** По форме как сама страница, чтобы она не прыгала. */
function ReportSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <CardSkeleton className="h-96" />
      <ListSkeleton rows={5} />
    </div>
  );
}
