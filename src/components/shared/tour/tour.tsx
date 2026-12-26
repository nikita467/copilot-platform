import { connection } from "next/server";
import { Suspense } from "react";

import { TourCard } from "@/components/shared/tour/tour-card";
import { getCurrentActor } from "@/lib/current-member";
import { logActionError } from "@/lib/log-action-error";
import { getTourTargets } from "@/modules/tour/service";
import type { TourTargets } from "@/modules/tour/steps";

/** База не ответила — экскурсии нет, но страница работает: карточка стоит в общем каркасе. */
async function loadTargets(): Promise<TourTargets | null> {
  await connection();
  try {
    const targets = await getTourTargets(await getCurrentActor());
    return targets === "forbidden" ? null : targets;
  } catch (error) {
    logActionError(error);
    return null;
  }
}

async function LoadedTour() {
  const targets = await loadTargets();
  return targets && <TourCard targets={targets} />;
}

/** Экскурсия по платформе. Видна, только если в адресе есть её шаг, а у роли — право. */
export function Tour() {
  return (
    <Suspense fallback={null}>
      <LoadedTour />
    </Suspense>
  );
}
