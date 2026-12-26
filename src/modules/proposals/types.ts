/**
 * Предложения ассистента. Из этих списков строятся enum в schema.ts.
 * Файл нарочно без импортов базы: его используют компоненты в браузере.
 */
export const PROPOSAL_ACTIONS = ["reassign_task", "raise_priority"] as const;
export type ProposalAction = (typeof PROPOSAL_ACTIONS)[number];

export const PROPOSAL_STATUSES = ["pending", "confirmed", "rejected", "stale"] as const;
export type ProposalStatus = (typeof PROPOSAL_STATUSES)[number];

/** Почему предложение больше нельзя выполнить. */
export const STALE_REASONS = [
  "task_deleted",
  "assignee_changed",
  "task_started",
  "assignee_unavailable",
  "overload_resolved",
  "would_overload",
  "superseded",
  "priority_changed",
] as const;
export type StaleReason = (typeof STALE_REASONS)[number];

export const PROPOSAL_DECISIONS = ["confirm", "reject"] as const;
export type ProposalDecision = (typeof PROPOSAL_DECISIONS)[number];

/** Предложение с именами: всё, что нужно карточке. */
export type Proposal = {
  id: string;
  status: ProposalStatus;
  staleReason: StaleReason | null;
  title: string;
  reason: string;
  /** null — задачу удалили: ссылки нет. */
  task: { id: string; title: string } | null;
  decidedByName: string | null;
  decidedAt: Date | null;
};

/** То же для браузера: дату форматирует сервер. */
export type ProposalView = Omit<Proposal, "decidedAt"> & {
  decidedAtLabel: string | null;
  /** Показывать ли «Подтвердить» и «Отклонить». Само решение всё равно проверяет сервис. */
  canDecide: boolean;
};
