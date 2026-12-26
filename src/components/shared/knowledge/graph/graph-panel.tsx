"use client";

import { ArrowRightIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode, RefObject } from "react";

import { AgentStatusBadge } from "@/components/shared/agents/agent-status-badge";
import { EntryTypeBadge } from "@/components/shared/knowledge/entry-type-badge";
import { getObjectHref } from "@/components/shared/knowledge/kinds";
import { StatusBadge } from "@/components/shared/status-badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { formatDateTime } from "@/lib/format";
import messages from "@/messages/ru.json";
import type { GraphNode } from "@/modules/knowledge/graph";

const t = messages.Knowledge;

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="break-words">{children}</dd>
    </div>
  );
}

function NodeFacts({ node }: { node: GraphNode }) {
  switch (node.kind) {
    case "entry":
      return (
        <>
          <Fact label={t.form.fields.type}>
            <EntryTypeBadge type={node.entryType} />
          </Fact>
          <Fact label={t.author}>{node.authorName}</Fact>
          <Fact label={t.created}>
            <time dateTime={node.createdAt}>{formatDateTime(new Date(node.createdAt))}</time>
          </Fact>
          <Fact label={t.form.fields.body}>
            <span className="whitespace-pre-wrap">{node.excerpt}</span>
          </Fact>
        </>
      );
    case "task":
      return (
        <>
          <Fact label={t.graph.panel.status}>
            <StatusBadge status={node.displayStatus} />
          </Fact>
          <Fact label={t.graph.panel.assignee}>
            {node.assigneeName ?? t.graph.panel.noAssignee}
          </Fact>
        </>
      );
    case "agent":
      return (
        <>
          <Fact label={t.graph.panel.status}>
            <AgentStatusBadge status={node.status} />
          </Fact>
          <Fact label={t.graph.panel.role}>{node.role}</Fact>
        </>
      );
  }
}

type GraphPanelProps = {
  node: GraphNode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Кнопка узла: сюда вернётся фокус после закрытия. */
  finalFocus: RefObject<HTMLButtonElement | null>;
};

/** Коротко об узле и ссылка на его страницу. Закрывается по Esc. */
export function GraphPanel({ node, open, onOpenChange, finalFocus }: GraphPanelProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        closeLabel={t.graph.panel.close}
        finalFocus={finalFocus}
        className="overflow-y-auto motion-reduce:transition-none"
      >
        <SheetHeader className="pr-12">
          <SheetDescription>{t.links.kinds[node.kind]}</SheetDescription>
          <SheetTitle className="break-words">{node.title}</SheetTitle>
        </SheetHeader>
        <dl className="flex flex-col gap-4 px-4">
          <NodeFacts node={node} />
        </dl>
        <SheetFooter>
          <Link href={getObjectHref(node)} className={buttonVariants()}>
            {t.graph.panel.open[node.kind]}
            <ArrowRightIcon aria-hidden data-icon="inline-end" />
          </Link>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
