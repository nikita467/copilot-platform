import type { Metadata } from "next";
import { Suspense } from "react";

import { SettingsNav } from "@/components/shared/settings/settings-nav";
import { ListSkeleton } from "@/components/shared/skeletons";
import messages from "@/messages/ru.json";

import { TeamSettingsSection } from "./team-settings-section";

export const metadata: Metadata = { title: messages.Settings.team.pageTitle };

export default function TeamSettingsPage() {
  return (
    <div className="flex flex-col gap-6">
      <SettingsNav current="team" />
      <Suspense fallback={<ListSkeleton rows={5} />}>
        <TeamSettingsSection />
      </Suspense>
    </div>
  );
}
