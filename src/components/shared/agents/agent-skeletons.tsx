import { CardSkeleton } from "@/components/shared/skeletons";

/** Заглушка списка агентов: та же сетка, что и у карточек, чтобы страница не прыгала. */
export function AgentCardSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      <CardSkeleton className="h-56 p-6" />
      <CardSkeleton className="h-56 p-6" />
      <CardSkeleton className="h-56 p-6" />
    </div>
  );
}
