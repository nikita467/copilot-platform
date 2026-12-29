"use client";

import { useEffect, useRef, useState } from "react";

import { describeProposalStatus, ProposalCard } from "@/components/shared/assistant/proposal-card";
import messages from "@/messages/ru.json";
import type { ProposalView } from "@/modules/proposals/types";
import { hiddenDuringTourBlock } from "@/modules/tour/steps";

const t = messages.Team;

const stayOnPage = () => {};

/** Предложения передать задачу. `proposals` — только те, что ещё ждут решения. */
export function TeamProposals({ proposals }: { proposals: ProposalView[] }) {
  // После решения сервер перестаёт присылать предложение, а человеку нужно увидеть результат.
  const [decided, setDecided] = useState<ProposalView[]>([]);
  const sectionRef = useRef<HTMLElement>(null);
  const decidedIds = new Set(decided.map(({ id }) => id));
  const items = [...decided, ...proposals.filter(({ id }) => !decidedIds.has(id))];
  const last = decided.at(-1);

  // Список мог обновиться раньше, чем пришёл ответ: тогда карточка с фокусом уже исчезла.
  useEffect(() => {
    if (last && document.activeElement === document.body) sectionRef.current?.focus();
  }, [last]);

  return (
    <section
      ref={sectionRef}
      tabIndex={-1}
      aria-labelledby="team-proposals"
      {...hiddenDuringTourBlock("workload")}
      className="flex flex-col gap-3 rounded-sm text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring"
    >
      <h2 id="team-proposals" className="text-base font-semibold">
        {t.proposals}
      </h2>
      {items.length === 0 && <p>{t.noProposals}</p>}
      {items.map((proposal) => (
        <ProposalCard
          key={proposal.id}
          proposal={proposal}
          onNavigate={stayOnPage}
          onDecided={(result) => setDecided((current) => [...current, result])}
        />
      ))}
      {/* Всегда в разметке, чтобы скринридер заметил появление текста. */}
      <p role="status" className="sr-only">
        {last && `${last.title}. ${describeProposalStatus(last)}`}
      </p>
    </section>
  );
}
