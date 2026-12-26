import Link from "next/link";

import { LINKS_TABLE_ID } from "@/components/shared/knowledge/graph/links-table-id";
import { getObjectHref, KINDS } from "@/components/shared/knowledge/kinds";
import { CELL, HEAD_CELL, SCROLL_REGION } from "@/components/shared/team/table-styles";
import messages from "@/messages/ru.json";
import type { GraphNode, KnowledgeGraph } from "@/modules/knowledge/graph";
import { getLinkLabel } from "@/modules/knowledge/link-groups";

const t = messages.Knowledge;

const HEADING_ID = "knowledge-links-title";
const COLUMNS = [t.graph.columns.source, t.graph.columns.type, t.graph.columns.target];

function ObjectLink({ node }: { node: GraphNode }) {
  const { icon: Icon } = KINDS[node.kind];
  return (
    <span className="flex items-start gap-2">
      <Icon aria-hidden className="mt-0.5 size-4 shrink-0" />
      <span className="flex min-w-0 flex-col">
        <Link
          href={getObjectHref(node)}
          className="rounded-sm font-medium break-words underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring"
        >
          {node.title}
        </Link>
        <span className="text-xs text-muted-foreground">{t.links.kinds[node.kind]}</span>
      </span>
    </span>
  );
}

type GraphLinksTableProps = { graph: KnowledgeGraph; emptyText: string };

/** «Связи списком»: всё, что нарисовано на графе, таблицей — для клавиатуры и скринридера. */
export function GraphLinksTable({ graph, emptyText }: GraphLinksTableProps) {
  const nodes = new Map(graph.nodes.map((node) => [node.key, node]));
  return (
    <section
      id={LINKS_TABLE_ID}
      tabIndex={-1}
      aria-labelledby={HEADING_ID}
      className="flex scroll-mt-20 flex-col gap-3 rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring"
    >
      <h2 id={HEADING_ID} className="text-base font-semibold">
        {t.graph.linksTitle}
      </h2>
      {graph.edges.length === 0 ? (
        <p className="text-sm">{emptyText}</p>
      ) : (
        <div role="region" aria-labelledby={HEADING_ID} tabIndex={0} className={SCROLL_REGION}>
          <table className="w-full border-collapse text-sm">
            <caption className="sr-only">{t.graph.linksTitle}</caption>
            <thead>
              <tr>
                {COLUMNS.map((column) => (
                  <th key={column} scope="col" className={HEAD_CELL}>
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {graph.edges.map(({ id, type, source, target }) => {
                const [from, to] = [nodes.get(source), nodes.get(target)];
                if (!from || !to) return null;
                return (
                  <tr key={id} className="border-t">
                    <td className={CELL}>
                      <ObjectLink node={from} />
                    </td>
                    <td className={`${CELL} whitespace-nowrap`}>
                      {getLinkLabel({ type, direction: "out" })}
                    </td>
                    <td className={CELL}>
                      <ObjectLink node={to} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
