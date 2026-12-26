import { CardSkeleton, ListSkeleton } from "@/components/shared/skeletons";

/** Скелетон карточки задачи: по форме как сама страница, чтобы она не прыгала. */
export default function TaskLoading() {
  return (
    <div className="flex flex-col gap-6">
      <CardSkeleton />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <CardSkeleton />
        <ListSkeleton rows={3} />
      </div>
    </div>
  );
}
