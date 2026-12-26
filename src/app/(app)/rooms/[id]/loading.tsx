import { CardSkeleton, ListSkeleton } from "@/components/shared/skeletons";

/** Скелетон комнаты: шапка и повестка, по форме как сама страница, чтобы она не прыгала. */
export default function RoomLoading() {
  return (
    <div className="flex flex-col gap-6">
      <CardSkeleton />
      <ListSkeleton rows={3} />
    </div>
  );
}
