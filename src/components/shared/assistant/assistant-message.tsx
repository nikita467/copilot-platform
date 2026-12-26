import { InfoIcon } from "lucide-react";
import Link from "next/link";

import { ProposalCard } from "@/components/shared/assistant/proposal-card";
import type { AssistantMessage, AssistantTopic } from "@/components/shared/assistant/use-assistant";
import { ErrorState } from "@/components/shared/error-state";
import { CardSkeleton } from "@/components/shared/skeletons";
import messages from "@/messages/ru.json";
import type { AnswerItem, AnswerSection, AssistantReply } from "@/modules/assistant/types";
import type { ProposalView } from "@/modules/proposals/types";

const t = messages.Assistant;

const LINK_CLASS =
  "rounded-sm font-medium text-heading underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring";

const describeTopic = (topic: AssistantTopic) =>
  topic.type === "question" ? t.scenarios[topic.scenario] : t.proposal.fromNotification;

type AssistantMessageViewProps = {
  message: AssistantMessage;
  onRetry: () => void;
  /** Перешли к задаче: панель пора закрыть, иначе она закроет собой страницу. */
  onNavigate: () => void;
  onDecided: (proposal: ProposalView) => void;
};

/** Вопрос человека и ответ на него: скелетон, ошибка с «Повторить» или сам ответ. */
export function AssistantMessageView({
  message,
  onRetry,
  onNavigate,
  onDecided,
}: AssistantMessageViewProps) {
  return (
    <section data-message className="flex flex-col gap-3 text-sm">
      <p className="self-end rounded-xl bg-secondary px-3 py-2 text-secondary-foreground">
        <span className="sr-only">{t.you}: </span>
        {describeTopic(message.topic)}
      </p>
      {message.status === "loading" && <CardSkeleton />}
      {message.status === "error" && (
        <ErrorState title={t.errorTitle} description={t.errorDescription} onRetry={onRetry} />
      )}
      {message.status === "ready" && (
        <Answer answer={message.answer} onNavigate={onNavigate} onDecided={onDecided} />
      )}
    </section>
  );
}

/** Ответы ассистента — на синей подложке (правило проекта). */
type AnswerProps = Pick<AssistantMessageViewProps, "onNavigate" | "onDecided"> & {
  answer: AssistantReply;
};

function Answer({ answer, onNavigate, onDecided }: AnswerProps) {
  return (
    <div className="flex flex-col gap-4 rounded-xl border border-info/30 bg-info/10 p-4 text-foreground">
      <p className="font-medium text-heading">
        <span className="sr-only">{t.assistant}: </span>
        {answer.summary}
      </p>
      {answer.sections.map((section) => (
        <Section key={section.title} section={section} onNavigate={onNavigate} />
      ))}
      {answer.note && (
        <p className="flex items-start gap-2">
          <InfoIcon aria-hidden className="size-4 shrink-0" />
          {answer.note}
        </p>
      )}
      {answer.proposals.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="font-medium">{t.suggestions}</h3>
          <ul className="flex flex-col gap-2">
            {answer.proposals.map((proposal) => (
              <li key={proposal.id}>
                <ProposalCard proposal={proposal} onNavigate={onNavigate} onDecided={onDecided} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function Section({ section, onNavigate }: { section: AnswerSection; onNavigate: () => void }) {
  const List = section.ordered ? "ol" : "ul";
  return (
    <div className="flex flex-col gap-2">
      <h3 className="font-medium">{section.title}</h3>
      <List
        className={`flex flex-col gap-2 pl-5 ${section.ordered ? "list-decimal" : "list-disc"}`}
      >
        {section.items.map((item) => (
          <li key={item.task?.id ?? item.title}>
            <Item item={item} onNavigate={onNavigate} />
          </li>
        ))}
      </List>
    </div>
  );
}

function Item({ item, onNavigate }: { item: AnswerItem; onNavigate: () => void }) {
  const { title, detail, task } = item;
  const link = task && (
    <Link href={`/tasks/${task.id}`} onClick={onNavigate} className={LINK_CLASS}>
      {task.title}
    </Link>
  );
  const titleIsTask = task?.title === title;
  return (
    <div className="flex flex-col gap-1 break-words">
      <p>{titleIsTask ? link : title}</p>
      {detail && <p>{detail}</p>}
      {link && !titleIsTask && (
        <p>
          {t.relatedTask} {link}
        </p>
      )}
    </div>
  );
}
