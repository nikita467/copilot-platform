import { Suspense } from "react";

import { sectionMetadata } from "@/components/shared/app-shell/section-metadata";
import { RoleGate } from "@/components/shared/auth/role-gate";
import { RoleNotice } from "@/components/shared/auth/role-notice";
import { EntrySearch } from "@/components/shared/knowledge/entry-search";
import { EntryTypeFilter } from "@/components/shared/knowledge/entry-type-filter";
import { GraphKindFilter } from "@/components/shared/knowledge/graph/graph-kind-filter";
import { KnowledgeViewSwitcher } from "@/components/shared/knowledge/knowledge-view-switcher";
import { NewEntryButton } from "@/components/shared/knowledge/new-entry-button";
import { GraphSkeleton, ListSkeleton } from "@/components/shared/skeletons";

import { KnowledgeGraphSection } from "./graph-section";
import { KnowledgeListSection } from "./list-section";
import { buildKnowledgeHref, type KnowledgeQuery, parseKnowledgeQuery } from "./query";

export const metadata = sectionMetadata("knowledge");

/** Сколько строк у скелетона: по числу записей в демо-проекте, чтобы страница не прыгала. */
const SKELETON_ROWS = 9;

type KnowledgePageProps = PageProps<"/knowledge">;

// С cacheComponents адрес можно читать только внутри Suspense, поэтому снаружи — общий скелетон.
export default function KnowledgePage({ searchParams }: KnowledgePageProps) {
  return (
    <Suspense fallback={<ListSkeleton rows={SKELETON_ROWS} />}>
      <Knowledge searchParams={searchParams} />
    </Suspense>
  );
}

async function Knowledge({ searchParams }: Pick<KnowledgePageProps, "searchParams">) {
  const query = parseKnowledgeQuery(await searchParams);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <KnowledgeViewSwitcher current={query.view} />
        <RoleGate permission="knowledge.edit" fallback={<RoleNotice />}>
          <NewEntryButton />
        </RoleGate>
      </div>
      {query.view === "graph" ? <GraphContent query={query} /> : <ListContent query={query} />}
    </div>
  );
}

function GraphContent({ query: { kinds } }: { query: KnowledgeQuery }) {
  return (
    <>
      <GraphKindFilter kinds={kinds} />
      {/* Без key: при смене фильтра прежний граф виден, пока не придёт новый. */}
      <Suspense fallback={<GraphSkeleton />}>
        <KnowledgeGraphSection kinds={kinds} />
      </Suspense>
    </>
  );
}

function ListContent({ query }: { query: KnowledgeQuery }) {
  const href = buildKnowledgeHref(query);
  return (
    <>
      {/* key: после сброса или перехода назад в поле виден запрос из адреса. */}
      <EntrySearch key={`search ${href}`} query={query} />
      <EntryTypeFilter
        current={query.type}
        buildHref={(type) => buildKnowledgeHref({ ...query, type })}
      />
      {/* key: при смене фильтра снова виден скелетон. */}
      <Suspense key={href} fallback={<ListSkeleton rows={SKELETON_ROWS} />}>
        <KnowledgeListSection query={query} />
      </Suspense>
    </>
  );
}
