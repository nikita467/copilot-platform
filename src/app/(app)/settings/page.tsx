import { Suspense } from "react";

import { sectionMetadata } from "@/components/shared/app-shell/section-metadata";
import { SettingsNav } from "@/components/shared/settings/settings-nav";
import { CardSkeleton } from "@/components/shared/skeletons";

import { ProfileSection } from "./profile-section";

export const metadata = sectionMetadata("settings");

export default function SettingsPage() {
  return (
    <div className="flex flex-col gap-6">
      <SettingsNav current="profile" />
      <Suspense fallback={<ProfileSkeleton />}>
        <ProfileSection />
      </Suspense>
    </div>
  );
}

/** По форме как сама страница, чтобы она не прыгала. */
function ProfileSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <CardSkeleton className="h-72" />
      <CardSkeleton className="h-48" />
    </div>
  );
}
