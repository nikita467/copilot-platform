"use client";

import type { Dialog } from "@base-ui/react/dialog";
import { FlaskConicalIcon, MessageCircleQuestionIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { AssistantMessageView } from "@/components/shared/assistant/assistant-message";
import { describeProposalStatus } from "@/components/shared/assistant/proposal-card";
import { clearProposalFromUrl } from "@/components/shared/assistant/proposal-from-url";
import type { AssistantMessage, useAssistant } from "@/components/shared/assistant/use-assistant";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";
import { ASSISTANT_SCENARIOS, type AssistantScenario } from "@/modules/assistant/types";
import type { ProposalView } from "@/modules/proposals/types";

const t = messages.Assistant;

type AssistantPanelProps = {
  handle: ReturnType<typeof Dialog.createHandle>;
  assistant: ReturnType<typeof useAssistant>;
};

/** Панель ассистента справа: история сверху, вопросы-подсказки снизу. */
export function AssistantPanel({ handle, assistant }: AssistantPanelProps) {
  const { messages: history, ask, retry, replaceProposal } = assistant;
  const [announcement, setAnnouncement] = useState("");
  const firstQuestionRef = useRef<HTMLButtonElement>(null);

  function handleDecided(proposal: ProposalView) {
    replaceProposal(proposal);
    setAnnouncement(`${proposal.title}. ${describeProposalStatus(proposal)}`);
  }

  function handleOpenChange(open: boolean) {
    if (open) return;
    clearProposalFromUrl();
    setAnnouncement("");
  }

  return (
    <Sheet handle={handle} onOpenChange={handleOpenChange}>
      <SheetContent
        closeLabel={t.close}
        initialFocus={firstQuestionRef}
        className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-md"
      >
        <SheetHeader className="gap-1 border-b pr-12">
          <SheetTitle>{t.title}</SheetTitle>
          <SheetDescription>{t.description}</SheetDescription>
          <p className="flex items-center gap-1 text-xs font-medium">
            <FlaskConicalIcon aria-hidden className="size-3.5 shrink-0" />
            {t.demoMode}
          </p>
        </SheetHeader>
        <History
          history={history}
          onRetry={retry}
          onNavigate={() => handle.close()}
          onDecided={handleDecided}
        />
        {/* Всегда в разметке, чтобы скринридер заметил появление текста. */}
        <p role="status" className="sr-only">
          {announcement}
        </p>
        <Questions firstRef={firstQuestionRef} pending={history.some(isLoading)} onAsk={ask} />
      </SheetContent>
    </Sheet>
  );
}

const isLoading = (message: AssistantMessage) => message.status === "loading";

type HistoryProps = {
  history: AssistantMessage[];
  onRetry: (message: AssistantMessage) => void;
  onNavigate: () => void;
  onDecided: (proposal: ProposalView) => void;
};

function History({ history, onRetry, onNavigate, onDecided }: HistoryProps) {
  const logRef = useRef<HTMLDivElement>(null);
  const last = history.at(-1);

  // Новый вопрос и его ответ показываем с начала, а не с конца: вывод всегда в первой строке.
  useEffect(() => {
    const log = logRef.current;
    const lastMessage = log?.querySelector<HTMLElement>("[data-message]:last-of-type");
    if (log && lastMessage) log.scrollTop = lastMessage.offsetTop;
  }, [last?.id, last?.status]);

  function handleRetry(message: AssistantMessage) {
    onRetry(message);
    // Кнопка «Повторить» сейчас исчезнет: без этого фокус потерялся бы.
    logRef.current?.focus({ preventScroll: true });
  }

  return (
    // tabIndex: длинную переписку можно прокрутить с клавиатуры.
    <div
      ref={logRef}
      role="log"
      aria-live="polite"
      aria-label={t.log}
      tabIndex={0}
      className="relative min-h-0 flex-1 overflow-y-auto p-4 outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset"
    >
      {history.length === 0 ? (
        <EmptyState
          icon={MessageCircleQuestionIcon}
          title={t.emptyTitle}
          description={t.emptyDescription}
        />
      ) : (
        <div className="flex flex-col gap-6">
          {history.map((message) => (
            <AssistantMessageView
              key={message.id}
              message={message}
              onRetry={() => handleRetry(message)}
              onNavigate={onNavigate}
              onDecided={onDecided}
            />
          ))}
        </div>
      )}
    </div>
  );
}

type QuestionsProps = {
  firstRef: React.Ref<HTMLButtonElement>;
  pending: boolean;
  onAsk: (scenario: AssistantScenario) => void;
};

/** Пока ассистент отвечает, кнопки через aria-disabled, а не disabled: иначе потерялся бы фокус. */
function Questions({ firstRef, pending, onAsk }: QuestionsProps) {
  return (
    <div role="group" aria-label={t.questions} className="flex flex-wrap gap-2 border-t p-4">
      {ASSISTANT_SCENARIOS.map((scenario, index) => (
        <Button
          key={scenario}
          ref={index === 0 ? firstRef : undefined}
          type="button"
          variant="outline"
          size="sm"
          aria-disabled={pending}
          onClick={() => onAsk(scenario)}
          className={cn(pending && "cursor-wait")}
        >
          {t.scenarios[scenario]}
        </Button>
      ))}
    </div>
  );
}
