"use client";

import { useState } from "react";

import { describeProposalStatus, ProposalCard } from "@/components/shared/assistant/proposal-card";
import messages from "@/messages/ru.json";
import type { ProposalView } from "@/modules/proposals/types";

const stayOnPage = () => {};

type AiServiceProposalsProps = {
  proposals: ProposalView[];
  /** Почему каких-то предложений нет. */
  note: string | null;
};

/** Предложения из ответа сервиса: выполняются только после «Подтвердить» (ADR 0005). */
export function AiServiceProposals({ proposals, note }: AiServiceProposalsProps) {
  const [items, setItems] = useState(proposals);
  const [last, setLast] = useState<ProposalView | null>(null);
  if (items.length === 0 && note === null) return null;

  function handleDecided(decided: ProposalView) {
    setItems((current) => current.map((item) => (item.id === decided.id ? decided : item)));
    setLast(decided);
  }

  return (
    <div className="flex flex-col gap-3">
      <h3 className="font-medium">{messages.AiServices.proposals}</h3>
      {items.map((proposal) => (
        <ProposalCard
          key={proposal.id}
          proposal={proposal}
          onNavigate={stayOnPage}
          onDecided={handleDecided}
        />
      ))}
      {note !== null && <p>{note}</p>}
      {/* Всегда в разметке, чтобы скринридер заметил появление текста. */}
      <p role="status" className="sr-only">
        {last && `${last.title}. ${describeProposalStatus(last)}`}
      </p>
    </div>
  );
}
