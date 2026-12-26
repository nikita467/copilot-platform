import { CardSkeleton, ListSkeleton } from "@/components/shared/skeletons";

/** Скелетон страницы участника: по форме как сама страница, чтобы она не прыгала. */
export default function MemberLoading() {
  return (
    <div className="flex flex-col gap-6">
      <CardSkeleton className="h-48" />
      <ListSkeleton rows={3} />
    </div>
  );
}
