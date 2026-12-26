"use client";

import { useCallback, useRef, useState } from "react";

import texts from "@/messages/ru.json";
import type { AssistantReply, AssistantScenario } from "@/modules/assistant/types";
import type { ProposalView } from "@/modules/proposals/types";

const t = texts.Assistant;

/** С чего началась запись в истории: вопрос или переход к предложению из уведомления. */
export type AssistantTopic =
  { type: "question"; scenario: AssistantScenario } | { type: "proposal"; proposalId: string };

export type AssistantMessage = { id: number; topic: AssistantTopic } & (
  { status: "loading" } | { status: "error" } | { status: "ready"; answer: AssistantReply }
);

const failed = (response: Response) => new Error(`Ассистент ответил с кодом ${response.status}`);

async function requestAnswer(scenario: AssistantScenario): Promise<AssistantReply> {
  const response = await fetch("/api/assistant", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ scenario }),
  });
  if (!response.ok) throw failed(response);
  return (await response.json()) as AssistantReply;
}

/** Предложение по ссылке показываем как обычный ответ с одной карточкой. */
async function requestProposal(id: string): Promise<AssistantReply> {
  const response = await fetch(`/api/assistant/proposals/${encodeURIComponent(id)}`);
  const reply = { mode: "demo", sections: [] } as const;
  if (response.status === 404) {
    return { ...reply, sections: [], summary: t.proposal.notFound, proposals: [] };
  }
  if (!response.ok) throw failed(response);
  const proposal = (await response.json()) as ProposalView;
  return { ...reply, sections: [], summary: t.proposal.linkedSummary, proposals: [proposal] };
}

const request = (topic: AssistantTopic) =>
  topic.type === "question" ? requestAnswer(topic.scenario) : requestProposal(topic.proposalId);

function withProposal(message: AssistantMessage, proposal: ProposalView): AssistantMessage {
  if (message.status !== "ready") return message;
  const proposals = message.answer.proposals.map((item) =>
    item.id === proposal.id ? proposal : item,
  );
  return { ...message, answer: { ...message.answer, proposals } };
}

/**
 * История вопросов и ответов. Живёт в памяти страницы: после перезагрузки начинается заново.
 * Вопросы идут по одному: пока ждём ответ, новый не отправляется.
 */
export function useAssistant() {
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  // ref, а не состояние: второй быстрый щелчок приходит раньше, чем React перерисует кнопки.
  const activeRequests = useRef(0);
  const nextId = useRef(1);

  /** Одно предложение может встречаться в истории несколько раз — обновляем везде. */
  const replaceProposal = useCallback((proposal: ProposalView) => {
    setMessages((current) => current.map((message) => withProposal(message, proposal)));
  }, []);

  const load = useCallback(
    async (id: number, topic: AssistantTopic) => {
      const replace = (message: AssistantMessage) =>
        setMessages((current) => current.map((item) => (item.id === id ? message : item)));

      activeRequests.current += 1;
      try {
        const answer = await request(topic);
        replace({ id, topic, status: "ready", answer });
        // То же предложение могло уже быть в истории со старым текстом или статусом.
        answer.proposals.forEach(replaceProposal);
      } catch (error) {
        console.error(error);
        replace({ id, topic, status: "error" });
      } finally {
        activeRequests.current -= 1;
      }
    },
    [replaceProposal],
  );

  const start = useCallback(
    (topic: AssistantTopic) => {
      const id = nextId.current++;
      setMessages((current) => [...current, { id, topic, status: "loading" }]);
      void load(id, topic);
    },
    [load],
  );

  const ask = useCallback(
    (scenario: AssistantScenario) => {
      if (activeRequests.current === 0) start({ type: "question", scenario });
    },
    [start],
  );

  /** Переход по ссылке не ждёт очереди: иначе он молча потерялся бы. */
  const showProposal = useCallback(
    (proposalId: string) => start({ type: "proposal", proposalId }),
    [start],
  );

  const retry = useCallback(
    ({ id, topic }: AssistantMessage) => {
      if (activeRequests.current > 0) return;
      setMessages((current) =>
        current.map((item) => (item.id === id ? { id, topic, status: "loading" } : item)),
      );
      void load(id, topic);
    },
    [load],
  );

  return { messages, ask, retry, showProposal, replaceProposal };
}
