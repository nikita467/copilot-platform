"use client";

import { useCallback, useId, useRef, useState, useTransition } from "react";

import { removeLinkAction } from "@/app/(app)/knowledge/actions";
import { LinkForm } from "@/components/shared/knowledge/link-form";
import { LinkList } from "@/components/shared/knowledge/link-list";
import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";
import type { KnowledgeLink, LinkTargets } from "@/modules/knowledge/types";

const t = messages.Knowledge.links;

type RelatedSectionProps = {
  entryId: string;
  links: KnowledgeLink[];
  /** null — роль не может менять связи: нет ни формы, ни кнопок «Убрать». */
  targets: LinkTargets | null;
};
type Message = { text: string; isError: boolean };

/** Блок «Связанное»: куда можно перейти от записи, добавить связь или убрать её. */
export function RelatedSection({ entryId, links, targets }: RelatedSectionProps) {
  const [message, setMessage] = useState<Message | null>(null);
  const [removing, startRemoving] = useTransition();
  // У каждой страницы свой: прошлые Next.js держит скрытыми в разметке.
  const headingId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);

  const clearMessage = useCallback(() => setMessage(null), []);
  const handleAdded = useCallback(() => setMessage({ text: t.added, isError: false }), []);

  function handleRemove(linkId: string) {
    if (removing) return;
    setMessage(null);
    startRemoving(async () => {
      let error: string | null;
      try {
        ({ error } = await removeLinkAction(entryId, linkId));
      } catch (cause) {
        // Сервер не ответил, например пропала сеть.
        console.error(cause);
        error = t.errors.save;
      }
      setMessage(error ? { text: error, isError: true } : { text: t.removed, isError: false });
      // Строка с нажатой кнопкой исчезнет: переводим фокус, чтобы он не потерялся.
      if (!error) headingRef.current?.focus();
    });
  }

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-4 rounded-xl border bg-card p-6 text-sm text-card-foreground"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id={headingId}
          ref={headingRef}
          tabIndex={-1}
          className="rounded-sm text-base font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring"
        >
          {t.title}
        </h2>
        {/* Всегда в разметке, чтобы скринридер заметил появление текста. */}
        <p role="status" className={cn(message?.isError && "text-destructive")}>
          {message?.text ?? ""}
        </p>
      </div>
      {links.length === 0 ? (
        <p>{targets ? t.empty : t.emptyReadOnly}</p>
      ) : (
        <LinkList links={links} onRemove={targets ? handleRemove : undefined} busy={removing} />
      )}
      {targets && (
        <LinkForm
          entryId={entryId}
          targets={targets}
          onSubmit={clearMessage}
          onAdded={handleAdded}
        />
      )}
    </section>
  );
}
