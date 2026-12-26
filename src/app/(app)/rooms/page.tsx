import { Suspense } from "react";

import { sectionMetadata } from "@/components/shared/app-shell/section-metadata";
import { RoleGate } from "@/components/shared/auth/role-gate";
import { RoleNotice } from "@/components/shared/auth/role-notice";
import { NewRoomButton } from "@/components/shared/rooms/new-room-button";
import { ListSkeleton } from "@/components/shared/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

import { RoomsListSection } from "./list-section";

export const metadata = sectionMetadata("rooms");

/** Сколько строк у скелетона: примерно столько комнат у команды обычно открыто. */
const SKELETON_ROWS = 3;

export default function RoomsPage() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-end">
        <Suspense fallback={<Skeleton className="h-8 w-40 motion-reduce:animate-none" />}>
          <RoleGate permission="rooms.edit" fallback={<RoleNotice />}>
            <NewRoomButton />
          </RoleGate>
        </Suspense>
      </div>
      <Suspense fallback={<ListSkeleton rows={SKELETON_ROWS} />}>
        <RoomsListSection />
      </Suspense>
    </div>
  );
}
