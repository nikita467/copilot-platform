import { Suspense } from "react";

import { sectionMetadata } from "@/components/shared/app-shell/section-metadata";
import { ListSkeleton } from "@/components/shared/skeletons";

import { NotificationListSection } from "./list-section";

export const metadata = sectionMetadata("notifications");

// С cacheComponents адрес можно читать только внутри Suspense, поэтому снаружи — скелетон.
export default function NotificationsPage({ searchParams }: PageProps<"/notifications">) {
  return (
    <Suspense fallback={<ListSkeleton rows={3} />}>
      <NotificationListSection searchParams={searchParams} />
    </Suspense>
  );
}
