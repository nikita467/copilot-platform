import { ArrowLeftIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { EntryDetails } from "@/components/shared/knowledge/entry-details";
import { RelatedSection } from "@/components/shared/knowledge/related-section";
import { buttonVariants } from "@/components/ui/button";
import { currentUserCan, getCurrentUser } from "@/lib/current-member";
import messages from "@/messages/ru.json";

import { loadKnowledgeEntry, loadLinkTargets } from "../controller";

type KnowledgeEntryPageProps = PageProps<"/knowledge/[id]">;

/** Заголовок вкладки — название записи. */
export async function generateMetadata({ params }: KnowledgeEntryPageProps): Promise<Metadata> {
  const { title } = await loadKnowledgeEntry((await params).id);
  return { title };
}

/** Страница записи: поля, текст, правка и блок «Связанное». */
export default async function KnowledgeEntryPage({ params }: KnowledgeEntryPageProps) {
  const entry = await loadKnowledgeEntry((await params).id);
  const [canEdit, canReview, { memberId }] = await Promise.all([
    currentUserCan("knowledge.edit"),
    currentUserCan("knowledge.review"),
    getCurrentUser(),
  ]);
  const targets = canEdit ? await loadLinkTargets(entry.id) : null;
  return (
    <div className="flex flex-col gap-6">
      <Link
        href="/knowledge"
        className={buttonVariants({ variant: "ghost", className: "self-start" })}
      >
        <ArrowLeftIcon aria-hidden data-icon="inline-start" />
        {messages.Knowledge.backToList}
      </Link>
      {/* key: сообщения и выбор в формах относятся к одной записи. */}
      <EntryDetails
        key={`details-${entry.id}`}
        entry={entry}
        canEdit={canEdit}
        reviewerId={canReview ? memberId : null}
      />
      <RelatedSection
        key={`links-${entry.id}`}
        entryId={entry.id}
        links={entry.links}
        targets={targets}
      />
    </div>
  );
}
