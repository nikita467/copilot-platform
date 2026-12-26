import type { ReactNode } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";

/** Скринридер слышит «Загрузка…»; сами полоски пустые, и он их пропускает. */
function LoadingRegion({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div role="status" aria-busy="true" className={className}>
      <span className="sr-only">{messages.Skeleton.loading}</span>
      {children}
    </div>
  );
}

/** Полоска-заглушка. Если в системе включено «уменьшить движение», она не мигает. */
function Bar({ className }: { className?: string }) {
  return <Skeleton className={cn("motion-reduce:animate-none", className)} />;
}

/** Заглушка карточки на время загрузки: по форме как StatCard. */
export function CardSkeleton({ className }: { className?: string }) {
  return (
    <LoadingRegion className={cn("flex flex-col gap-3 rounded-xl border bg-card p-4", className)}>
      <Bar className="h-4 w-1/2" />
      <Bar className="h-8 w-1/3" />
      <Bar className="h-4 w-1/4" />
    </LoadingRegion>
  );
}

/** Заглушка списка: строки с кружком (аватар), двумя полосками текста и бейджем. */
export function ListSkeleton({ rows = 3, className }: { rows?: number; className?: string }) {
  return (
    <LoadingRegion className={cn("flex flex-col divide-y rounded-xl border bg-card", className)}>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center gap-3 p-4">
          <Bar className="size-8 shrink-0 rounded-full" />
          <div className="flex flex-1 flex-col gap-2">
            <Bar className="h-4 w-2/3" />
            <Bar className="h-3 w-1/3" />
          </div>
          <Bar className="h-6 w-20 rounded-full" />
        </div>
      ))}
    </LoadingRegion>
  );
}

/** Заглушка доски: колонки с заголовком и серыми карточками, по форме как настоящая доска. */
export function BoardSkeleton({
  columns = 4,
  cards = 3,
  className,
}: {
  columns?: number;
  cards?: number;
  className?: string;
}) {
  return (
    <LoadingRegion className={cn("flex items-start gap-4 overflow-hidden", className)}>
      {Array.from({ length: columns }, (_, column) => (
        <div key={column} className="flex w-72 shrink-0 flex-col gap-3 rounded-xl bg-muted/40 p-3">
          <Bar className="h-5 w-1/2" />
          {Array.from({ length: cards }, (_, card) => (
            <div key={card} className="flex flex-col gap-3 rounded-lg border bg-card p-3">
              <Bar className="h-4 w-4/5" />
              <div className="flex items-center gap-2">
                <Bar className="size-6 shrink-0 rounded-full" />
                <Bar className="h-3 w-1/2" />
              </div>
              <Bar className="h-3 w-1/3" />
            </div>
          ))}
        </div>
      ))}
    </LoadingRegion>
  );
}

/** Заглушка графа: рамка полотна и колонки узлов. Высота — как у настоящего графа. */
export function GraphSkeleton({ className }: { className?: string }) {
  return (
    <LoadingRegion
      className={cn(
        "mt-10 flex h-[70svh] min-h-96 items-center gap-16 overflow-hidden rounded-xl border p-6",
        className,
      )}
    >
      {[2, 3, 4, 2].map((nodes, column) => (
        <div key={column} className="flex w-52 shrink-0 flex-col gap-8">
          {Array.from({ length: nodes }, (_, node) => (
            <Bar key={node} className="h-20 w-full rounded-lg" />
          ))}
        </div>
      ))}
    </LoadingRegion>
  );
}

/** Заглушка формы: подпись и поле ввода на каждой строке. */
export function FormSkeleton({ fields = 3, className }: { fields?: number; className?: string }) {
  return (
    <LoadingRegion className={cn("flex flex-col gap-4", className)}>
      {Array.from({ length: fields }, (_, index) => (
        <div key={index} className="flex flex-col gap-2">
          <Bar className="h-4 w-1/3" />
          <Bar className="h-8 w-full" />
        </div>
      ))}
    </LoadingRegion>
  );
}
