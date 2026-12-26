/**
 * База знаний. Из этих списков строятся enum в schema.ts.
 * Файл нарочно без импортов базы: его используют компоненты в браузере.
 */

export const KNOWLEDGE_ENTRY_TYPES = ["decision", "research", "metric", "agreement"] as const;
export type KnowledgeEntryType = (typeof KNOWLEDGE_ENTRY_TYPES)[number];

/** «Связано с» одинаково в обе стороны, у остальных есть направление: откуда → куда. */
export const KNOWLEDGE_LINK_TYPES = ["based_on", "affects", "relates_to"] as const;
export type KnowledgeLinkType = (typeof KNOWLEDGE_LINK_TYPES)[number];

/** С чем можно связать запись. */
export const LINK_TARGET_KINDS = ["entry", "task", "agent"] as const;
export type LinkTargetKind = (typeof LINK_TARGET_KINDS)[number];

export const ENTRY_TITLE_MAX_LENGTH = 120;
export const ENTRY_BODY_MAX_LENGTH = 10_000;

export type KnowledgeEntryListItem = {
  id: string;
  title: string;
  type: KnowledgeEntryType;
  authorName: string;
  /** Время в ISO, чтобы его можно было отдать и в браузер. */
  createdAt: string;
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

export type KnowledgeEntryCard = KnowledgeEntryListItem & {
  body: string;
  links: KnowledgeLink[];
};

/** Из чего выбирать при добавлении связи. */
export type LinkTargets = Record<LinkTargetKind, { id: string; title: string }[]>;
