/**
 * Комнаты (ADR 0009). Из этих списков строятся enum в schema.ts.
 * Файл нарочно без импортов базы: его используют компоненты в браузере.
 */

export const ROOM_TYPES = ["planning", "retro", "grooming"] as const;
export type RoomType = (typeof ROOM_TYPES)[number];

export const ROOM_STATUSES = ["open", "closed"] as const;
export type RoomStatus = (typeof ROOM_STATUSES)[number];

/** Типы комнат, у которых есть повестка из задач и голосование. */
export const AGENDA_ROOM_TYPES = ["planning", "grooming"] as const satisfies readonly RoomType[];

/** Шкала голосования в часах. Фиксированная: так проще выбирать с клавиатуры и меньше разброс. */
export const VOTE_SCALE_HOURS = [1, 2, 4, 8, 16, 24, 40] as const;
export type VoteHours = (typeof VOTE_SCALE_HOURS)[number];

/** Колонки доски ретро, в порядке показа. */
export const RETRO_COLUMNS = ["went_well", "went_wrong", "try_next"] as const;
export type RetroColumn = (typeof RETRO_COLUMNS)[number];

export const RETRO_CARD_MAX_LENGTH = 500;

/** Что можно сделать из итога комнаты (ADR 0011): задачу или запись базы знаний. */
export const ROOM_OUTCOME_KINDS = ["task", "knowledge_entry"] as const;
export type RoomOutcomeKind = (typeof ROOM_OUTCOME_KINDS)[number];

/** Откуда итог: решение по пункту повестки или карточка ретро. */
export const OUTCOME_SOURCE_KINDS = ["agenda_item", "retro_card"] as const;
export type OutcomeSourceKind = (typeof OUTCOME_SOURCE_KINDS)[number];

/** Что уже сделано из решения или карточки. deleted — задачу или запись потом удалили. */
export type RoomOutcomeView = {
  kind: RoomOutcomeKind;
  targetId: string;
  title: string;
  deleted: boolean;
};

/** Что решили в комнате за период: для отчёта. */
export type RoomResult = {
  id: string;
  title: string;
  type: RoomType;
  decisions: { taskId: string; taskTitle: string; text: string; hours: number | null }[];
  /** Задачи и записи, сделанные из решений и карточек ретро. */
  outcomes: RoomOutcomeView[];
};

export const ROOM_TITLE_MAX_LENGTH = 120;
export const DECISION_MAX_LENGTH = 2000;
/** Итоговая оценка в решении: от 0,5 до 999 ч, шаг 0,5 ч проверяет форма. */
export const DECISION_HOURS_MAX = 999;

export function isVoteHours(value: number): value is VoteHours {
  return (VOTE_SCALE_HOURS as readonly number[]).includes(value);
}

export function hasAgenda(type: RoomType): boolean {
  return (AGENDA_ROOM_TYPES as readonly RoomType[]).includes(type);
}

/** Доска ретро есть только у комнат типа «ретро». */
export function hasRetroBoard(type: RoomType): boolean {
  return type === "retro";
}

/** Итог голосования по пункту. Часы округлены до 0,1. */
export type VoteSummary = {
  count: number;
  average: number;
  min: number;
  max: number;
  /** Разброс: максимум минус минимум. */
  spread: number;
};

export type RoomMember = { id: string; name: string };

/** Голоса пункта глазами одного человека. Значения скрыты, пока он сам не проголосовал. */
export type AgendaVotes = {
  /** Кто уже проголосовал (без значений) — видно всем. */
  voterIds: string[];
  myVote: VoteHours | null;
  /** null — итог пока скрыт или голосов нет. */
  summary: VoteSummary | null;
  /** Кто сколько поставил. Пусто, пока итог скрыт. */
  revealed: { memberId: string; hours: number }[];
};

export type AgendaItemView = {
  id: string;
  taskId: string;
  taskTitle: string;
  /** Признаки готовности для груминга. */
  hasEstimate: boolean;
  hasRice: boolean;
  votes: AgendaVotes;
  decision: { text: string; hours: number | null; decidedAt: string } | null;
  /** Задача или запись, сделанные из решения. */
  outcomes: RoomOutcomeView[];
};

/** Задача бэклога, которую можно добавить в повестку. */
export type BacklogTask = { id: string; title: string };

export type RoomListItem = {
  id: string;
  type: RoomType;
  title: string;
  status: RoomStatus;
  facilitator: RoomMember;
  participants: RoomMember[];
  /** Время в ISO, чтобы его можно было отдать и в браузер. */
  createdAt: string;
};

/** Карточка доски ретро глазами одного человека. */
export type RetroCardView = {
  id: string;
  column: RetroColumn;
  text: string;
  author: RoomMember;
  /** Время в ISO. */
  createdAt: string;
  /** Править может автор, удалять — автор или ведущий. В закрытой комнате — никто. */
  can: { edit: boolean; delete: boolean };
  /** Задача или запись, сделанные из карточки. */
  outcomes: RoomOutcomeView[];
};

export type RoomView = RoomListItem & {
  /** Кто смотрит: от этого зависят «вы» в списке участников и видимость голосов. */
  viewerId: string;
  closedAt: string | null;
  agenda: AgendaItemView[];
  /** Карточки доски ретро по времени добавления. У других типов комнат пусто. */
  retroCards: RetroCardView[];
  /** Что может текущий человек. Кнопки прячем по этим флагам, но проверяет всё равно сервис. */
  can: {
    vote: boolean;
    manage: boolean;
    addCards: boolean;
    /** Сделать из решения или карточки задачу или запись. Можно и в закрытой комнате. */
    convert: boolean;
  };
};
