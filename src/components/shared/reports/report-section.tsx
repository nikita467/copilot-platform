import type { ReactNode } from "react";

import { Card, CardContent } from "@/components/ui/card";

/** Раздел отчёта: карточка с заголовком второго уровня. */
export function ReportSection({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id}>
      <Card>
        <CardContent className="flex flex-col gap-5">
          <h2 id={id} className="text-base font-semibold">
            {title}
          </h2>
          {children}
        </CardContent>
      </Card>
    </section>
  );
}
