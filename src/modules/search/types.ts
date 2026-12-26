import type { DisplayStatus } from "@/modules/tasks/task-status";

/** Найденная задача: всё, что нужно строке результатов. */
export type TaskHit = {
  id: string;
  title: string;
  /** Статус для экрана, с «Просрочено». */
  displayStatus: DisplayStatus;
  assigneeName: string | null;
};

/** Найденный участник команды. */
export type PersonHit = {
  id: string;
  fullName: string;
};

export type SearchResults = {
  tasks: TaskHit[];
  people: PersonHit[];
};

export const EMPTY_SEARCH_RESULTS: SearchResults = { tasks: [], people: [] };
