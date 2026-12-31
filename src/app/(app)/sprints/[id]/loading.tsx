import { CardSkeleton, ListSkeleton } from "@/components/shared/skeletons";

/** Скелетон спринта: шапка и задачи, по форме как сама страница, чтобы она не прыгала. */
export default function SprintLoading() {
  return (
    <div className="flex flex-col gap-6">
      <CardSkeleton />
      <ListSkeleton rows={7} />
    </div>
  );
}
