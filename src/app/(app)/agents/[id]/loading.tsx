import { CardSkeleton, ListSkeleton } from "@/components/shared/skeletons";

/** Скелетон страницы агента: по форме как сама страница, чтобы она не прыгала. */
export default function AgentLoading() {
  return (
    <div className="flex flex-col gap-6">
      <CardSkeleton className="h-80 p-6" />
      <ListSkeleton rows={3} />
    </div>
  );
}
