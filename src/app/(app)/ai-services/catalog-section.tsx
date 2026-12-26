import { SparklesIcon } from "lucide-react";

import { AiServiceList } from "@/components/shared/ai-services/ai-service-list";
import { EmptyState } from "@/components/shared/empty-state";
import messages from "@/messages/ru.json";
import type { AiServiceCategory } from "@/modules/ai-services/types";

import { loadAiServices } from "./controller";

const t = messages.AiServices;

/** Каталог или подсказка: сервисов нет совсем или нет в выбранной категории. */
export async function CatalogSection({ category }: { category: AiServiceCategory | null }) {
  const { items, total } = await loadAiServices(category);
  if (total === 0) {
    return <EmptyState icon={SparklesIcon} title={t.emptyTitle} description={t.emptyDescription} />;
  }
  if (items.length === 0) {
    return (
      <EmptyState
        icon={SparklesIcon}
        title={t.emptyCategoryTitle}
        description={t.emptyCategoryDescription}
      />
    );
  }
  return <AiServiceList services={items} />;
}
