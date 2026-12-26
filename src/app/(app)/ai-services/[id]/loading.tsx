import { CardSkeleton, ListSkeleton } from "@/components/shared/skeletons";

/** Скелетон страницы сервиса: по форме как сама страница, чтобы она не прыгала. */
export default function AiServiceLoading() {
  return (
    <div className="flex flex-col gap-6">
      <CardSkeleton className="h-80 p-6" />
      <ListSkeleton rows={3} />
    </div>
  );
}
