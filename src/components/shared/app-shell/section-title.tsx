"use client";

import { usePathname } from "next/navigation";
import { Suspense } from "react";

import { findSection } from "@/components/shared/app-shell/nav-items";

const TITLE_CLASS = "truncate text-lg font-semibold";

function CurrentTitle() {
  const section = findSection(usePathname());
  return <h1 className={TITLE_CLASS}>{section?.label ?? "Ко-Пилот"}</h1>;
}

/** Заголовок текущего раздела в шапке. */
export function SectionTitle() {
  return (
    <Suspense fallback={<span className={TITLE_CLASS} />}>
      <CurrentTitle />
    </Suspense>
  );
}
