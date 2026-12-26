import { Suspense } from "react";

import { CategoryFilter } from "@/components/shared/ai-services/category-filter";
import { sectionMetadata } from "@/components/shared/app-shell/section-metadata";
import { CardSkeleton } from "@/components/shared/skeletons";

import { CatalogSection } from "./catalog-section";
import { buildCatalogHref, parseCategory } from "./query";

export const metadata = sectionMetadata("aiServices");

type AiServicesPageProps = PageProps<"/ai-services">;

export default function AiServicesPage({ searchParams }: AiServicesPageProps) {
  return (
    <Suspense fallback={<CatalogSkeleton />}>
      <Catalog searchParams={searchParams} />
    </Suspense>
  );
}

async function Catalog({ searchParams }: Pick<AiServicesPageProps, "searchParams">) {
  const category = parseCategory(await searchParams);
  return (
    <div className="flex flex-col gap-4">
      <CategoryFilter current={category} buildHref={buildCatalogHref} />
      {/* key: при смене категории снова виден скелетон. */}
      <Suspense key={category} fallback={<CatalogSkeleton />}>
        <CatalogSection category={category} />
      </Suspense>
    </div>
  );
}

/** Та же сетка, что и у карточек, чтобы страница не прыгала. */
function CatalogSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      <CardSkeleton className="h-72 p-6" />
      <CardSkeleton className="h-72 p-6" />
      <CardSkeleton className="h-72 p-6" />
    </div>
  );
}
