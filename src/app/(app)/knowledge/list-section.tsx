import { BookOpenIcon, ListFilterIcon } from "lucide-react";
import Link from "next/link";

import { EmptyState } from "@/components/shared/empty-state";
import { EntryList } from "@/components/shared/knowledge/entry-list";
import { buttonVariants } from "@/components/ui/button";
import { currentUserCan } from "@/lib/current-member";
import { fillTemplate } from "@/lib/fill-template";
import messages from "@/messages/ru.json";

import { loadKnowledgeEntries } from "./controller";
import type { KnowledgeQuery } from "./query";

const t = messages.Knowledge;

/** Список записей или подсказка: записей нет совсем или ничего не нашлось. */
export async function KnowledgeListSection({ query }: { query: KnowledgeQuery }) {
  const { items, total } = await loadKnowledgeEntries(query);

  if (total === 0) {
    const canEdit = await currentUserCan("knowledge.edit");
    return (
      <EmptyState
        icon={BookOpenIcon}
        title={t.emptyTitle}
        description={canEdit ? t.emptyDescription : t.emptyReadOnly}
      />
    );
  }

  return (
    <>
      {/* role="status": после фильтра скринридер сам прочитает, сколько записей осталось. */}
      <p role="status" className="text-sm text-muted-foreground">
        {fillTemplate(t.shown, { shown: items.length, total })}
      </p>
      {items.length > 0 ? (
        <EntryList entries={items} />
      ) : (
        <div className="flex flex-col items-center gap-4">
          <EmptyState
            icon={ListFilterIcon}
            title={t.emptyFilterTitle}
            description={t.emptyFilterDescription}
          />
          <Link href="/knowledge" className={buttonVariants({ variant: "outline" })}>
            {t.resetFilter}
          </Link>
        </div>
      )}
    </>
  );
}
