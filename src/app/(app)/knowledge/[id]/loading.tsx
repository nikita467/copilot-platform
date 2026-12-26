import { CardSkeleton, ListSkeleton } from "@/components/shared/skeletons";

/** Скелетон страницы записи: по форме как сама страница, чтобы она не прыгала. */
export default function KnowledgeEntryLoading() {
  return (
    <div className="flex flex-col gap-6">
      <CardSkeleton className="h-64 p-6" />
      <ListSkeleton rows={4} />
    </div>
  );
}
