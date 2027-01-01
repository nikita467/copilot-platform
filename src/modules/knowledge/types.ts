/**
 * База знаний. Из этих списков строятся enum в schema.ts.
 * Файл нарочно без импортов базы: его используют компоненты в браузере.
 */

import type { AnomalyRef } from "@/modules/metrics/types";

/** Записи с одним текстом. */
export const TEXT_ENTRY_TYPES = ["decision", "research", "metric", "agreement"] as const;
export type TextEntryType = (typeof TEXT_ENTRY_TYPES)[number];

/** Разбор: вместо текста — «Проблема», «Что сделали» и «Результат» (ADR 0025). */
export const CASE_TYPE = "case";

export const KNOWLEDGE_ENTRY_TYPES = [...TEXT_ENTRY_TYPES, CASE_TYPE] as const;
export type KnowledgeEntryType = (typeof KNOWLEDGE_ENTRY_TYPES)[number];

/** Поля разбора в том порядке, в каком их читают. */
export const CASE_FIELDS = ["problem", "actions", "result"] as const;
export type CaseField = (typeof CASE_FIELDS)[number];

/** «Связано с» одинаково в обе стороны, у остальных есть направление: откуда → куда. */
export const KNOWLEDGE_LINK_TYPES = ["based_on", "affects", "relates_to"] as const;
export type KnowledgeLinkType = (typeof KNOWLEDGE_LINK_TYPES)[number];

/** С чем можно связать запись. */
export const LINK_TARGET_KINDS = ["entry", "task", "agent"] as const;
export type LinkTargetKind = (typeof LINK_TARGET_KINDS)[number];

export const ENTRY_TITLE_MAX_LENGTH = 120;
export const ENTRY_BODY_MAX_LENGTH = 10_000;
export const CASE_FIELD_MAX_LENGTH = 5_000;

export type TextContent = { type: TextEntryType; body: string };
/** null — поле ещё не заполнили: что сделали и чем кончилось, часто узнают позже. */
export type CaseContent = {
  type: typeof CASE_TYPE;
  problem: string;
  actions: string | null;
  result: string | null;
};
/** Содержание записи: у разбора свои поля, у остальных типов — текст. */
export type EntryContent = TextContent | CaseContent;

/** Начало каждого поля разбора одной строкой. null — поле ещё не заполнили. */
export type CaseExcerpt = Omit<CaseContent, "type">;

/** Отметка «Проверено» (ADR 0026). */
export type EntryReview = {
  reviewerName: string;
  /** Время в ISO. */
  reviewedAt: string;
  /** Запись проверил её же автор. */
  isSelfReview: boolean;
};

/** Общее для списка и страницы записи. */
type KnowledgeEntryHead = {
  id: string;
  title: string;
  type: KnowledgeEntryType;
  authorName: string;
  /** Время в ISO, чтобы его можно было отдать и в браузер. */
  createdAt: string;
  /** null — ещё не проверили или после проверки запись изменили. */
  review: EntryReview | null;
};

export type KnowledgeEntryListItem = KnowledgeEntryHead & {
  /** null — запись не разбор. */
  caseExcerpt: CaseExcerpt | null;
};

export type LinkTarget = { kind: LinkTargetKind; id: string };
export type LinkedObject = LinkTarget & { title: string };

/** Связь глазами одной из записей. */
export type KnowledgeLink = {
  id: string;
  type: KnowledgeLinkType;
  /** out — связь начинается в этой записи, in — ведёт в неё. */
  direction: "out" | "in";
  object: LinkedObject;
};

export type KnowledgeEntryCard = KnowledgeEntryHead &
  EntryContent & {
    links: KnowledgeLink[];
    authorId: string;
    /** Какую аномалию разбирает запись. null — запись не про аномалию. */
    anomaly: AnomalyRef | null;
    /** Какой текст видит человек: «Проверено» ставится только ему, а не более новому. */
    version: string;
  };

/** Из чего выбирать при добавлении связи. */
export type LinkTargets = Record<LinkTargetKind, { id: string; title: string }[]>;
