"use client";

import {
  BanIcon,
  CheckIcon,
  CircleCheckIcon,
  HistoryIcon,
  type LucideIcon,
  UserCheckIcon,
  XIcon,
} from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";

import { decideProposalAction } from "@/app/(app)/assistant/actions";
import { RoleNotice } from "@/components/shared/auth/role-notice";
import { Button } from "@/components/ui/button";
import { fillTemplate } from "@/lib/fill-template";
import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";
import type { ProposalDecision, ProposalStatus, ProposalView } from "@/modules/proposals/types";

const t = messages.Assistant;

/** Иконка и цвет статуса. Рядом всегда текст: цвет не единственный признак. */
const STATUS_APPEARANCE: Record<ProposalStatus, { icon: LucideIcon; className: string }> = {
  pending: { icon: UserCheckIcon, className: "text-foreground" },
  confirmed: { icon: CircleCheckIcon, className: "text-success" },
  rejected: { icon: BanIcon, className: "text-foreground" },
  stale: { icon: HistoryIcon, className: "text-warning" },
};

export function describeProposalStatus(proposal: ProposalView): string {
  const { status, staleReason, decidedByName, decidedAtLabel } = proposal;
  if (status === "pending") return t.needsConfirmation;
  if (status === "stale") {
    const reason = staleReason ? t.proposal.staleReasons[staleReason] : "";
    return fillTemplate(t.proposal.stale, { reason });
  }
  return fillTemplate(t.proposal[status], {
    name: decidedByName ?? "",
    date: decidedAtLabel ?? "",
  });
}

type ProposalCardProps = {
  proposal: ProposalView;
  onNavigate: () => void;
  /** Решение сохранено: обновить карточку везде и озвучить результат. */
  onDecided: (proposal: ProposalView) => void;
};

/**
 * Предложение ассистента. Пока ждёт решения — с кнопками, потом — с результатом.
 * Роль не может решать — вместо кнопок объяснение.
 */
export function ProposalCard({ proposal, onNavigate, onDecided }: ProposalCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { status, title, reason, task, canDecide } = proposal;

  async function handleDecide(decision: ProposalDecision) {
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      const result = await decideProposalAction(proposal.id, decision);
      if (result.success) {
        onDecided(result.proposal);
        // Кнопки сейчас исчезнут: без этого фокус потерялся бы.
        cardRef.current?.focus({ preventScroll: true });
      } else {
        setError(result.message);
      }
    } catch (cause) {
      // Сюда попадаем, если запрос не дошёл до сервера.
      console.error(cause);
      setError(t.proposal.saveError);
    } finally {
      setPending(false);
    }
  }

  return (
    <div
      ref={cardRef}
      role="group"
      aria-label={title}
      tabIndex={-1}
      className="flex flex-col gap-2 rounded-lg border bg-card p-3 text-card-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring"
    >
      <StatusLine proposal={proposal} />
      <p className="font-medium break-words text-heading">{title}</p>
      <p className="break-words">{reason}</p>
      {task && (
        <p>
          {t.relatedTask}{" "}
          <Link
            href={`/tasks/${task.id}`}
            onClick={onNavigate}
            className="rounded-sm font-medium text-heading underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring"
          >
            {task.title}
          </Link>
        </p>
      )}
      {status === "pending" && canDecide && (
        <DecisionButtons title={title} pending={pending} onDecide={handleDecide} />
      )}
      {status === "pending" && !canDecide && <RoleNotice text={t.proposal.readOnly} />}
      {/* Всегда в разметке, чтобы скринридер заметил появление текста. */}
      <p role="alert" className="text-destructive empty:hidden">
        {error}
      </p>
    </div>
  );
}

/** aria-live="off": результат озвучивает общая область панели, иначе он прочитался бы дважды. */
function StatusLine({ proposal }: { proposal: ProposalView }) {
  const { icon: Icon, className } = STATUS_APPEARANCE[proposal.status];
  return (
    <div aria-live="off" className="flex flex-col gap-1">
      <p className={cn("flex items-start gap-1 text-sm font-medium", className)}>
        <Icon aria-hidden className="size-5 shrink-0" />
        {describeProposalStatus(proposal)}
      </p>
      {proposal.status === "stale" && <p>{t.proposal.staleHint}</p>}
    </div>
  );
}

type DecisionButtonsProps = {
  title: string;
  pending: boolean;
  onDecide: (decision: ProposalDecision) => void;
};

/** Во время сохранения кнопки через aria-disabled, а не disabled: иначе потерялся бы фокус. */
function DecisionButtons({ title, pending, onDecide }: DecisionButtonsProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        type="button"
        size="sm"
        aria-label={fillTemplate(t.proposal.confirmFor, { title })}
        aria-disabled={pending}
        onClick={() => onDecide("confirm")}
      >
        <CheckIcon aria-hidden data-icon="inline-start" />
        {t.proposal.confirm}
      </Button>
      <Button
        type="button"
        size="sm"
        variant="outline"
        aria-label={fillTemplate(t.proposal.rejectFor, { title })}
        aria-disabled={pending}
        onClick={() => onDecide("reject")}
      >
        <XIcon aria-hidden data-icon="inline-start" />
        {t.proposal.reject}
      </Button>
      {pending && <span>{t.proposal.saving}</span>}
    </div>
  );
}
