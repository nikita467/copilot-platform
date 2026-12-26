import { BookOpenIcon, ListFilterIcon } from "lucide-react";
import Link from "next/link";

import { EmptyState } from "@/components/shared/empty-state";
import { GraphLinksTable } from "@/components/shared/knowledge/graph/graph-links-table";
import { GraphView } from "@/components/shared/knowledge/graph/graph-view";
import { buttonVariants } from "@/components/ui/button";
import { currentUserCan } from "@/lib/current-member";
import { fillTemplate } from "@/lib/fill-template";
import messages from "@/messages/ru.json";
import { filterGraph } from "@/modules/knowledge/graph";
import { LINK_TARGET_KINDS, type LinkTargetKind } from "@/modules/knowledge/types";

import { loadKnowledgeGraph } from "./controller";
import { buildGraphHref } from "./graph-href";

const t = messages.Knowledge;

/** Граф и те же связи таблицей. Или подсказка: записей нет совсем или фильтр всё скрыл. */
export async function KnowledgeGraphSection({ kinds }: { kinds: LinkTargetKind[] }) {
  const fullGraph = await loadKnowledgeGraph();

  if (fullGraph.nodes.length === 0) {
    const canEdit = await currentUserCan("knowledge.edit");
    return (
      <EmptyState
        icon={BookOpenIcon}
        title={t.emptyTitle}
        description={canEdit ? t.emptyDescription : t.emptyReadOnly}
      />
    );
  }

  const graph = filterGraph(fullGraph, kinds);
  const hiddenLinks = graph.edges.length === 0 && fullGraph.edges.length > 0;
  return (
    <>
      <p role="status" className="text-sm text-muted-foreground">
        {fillTemplate(t.graph.shown, { nodes: graph.nodes.length, links: graph.edges.length })}
      </p>
      {graph.nodes.length > 0 ? (
        <>
          {/* key: после фильтра полотно строится заново и показывает граф с начала. */}
          <GraphView key={kinds.join()} graph={graph} />
          <GraphLinksTable
            graph={graph}
            emptyText={hiddenLinks ? t.graph.linksHidden : t.graph.linksEmpty}
          />
        </>
      ) : (
        <div className="flex flex-col items-center gap-4">
          <EmptyState
            icon={ListFilterIcon}
            title={t.graph.emptyFilterTitle}
            description={t.graph.emptyFilterDescription}
          />
          <Link
            href={buildGraphHref(LINK_TARGET_KINDS)}
            scroll={false}
            className={buttonVariants({ variant: "outline" })}
          >
            {t.graph.resetFilter}
          </Link>
        </div>
      )}
    </>
  );
}
