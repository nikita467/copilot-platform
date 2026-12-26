import type { Metadata } from "next";

import { getSection, type SectionId } from "@/components/shared/app-shell/nav-items";

/** Заголовок вкладки браузера для страницы раздела. */
export function sectionMetadata(id: SectionId): Metadata {
  return { title: getSection(id).label };
}
