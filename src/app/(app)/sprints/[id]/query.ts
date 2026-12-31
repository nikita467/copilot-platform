import { z } from "zod";

/** Вкладка страницы спринта. */
export const SPRINT_VIEWS = ["tasks", "days", "burndown"] as const;
export type SprintPageView = (typeof SPRINT_VIEWS)[number];

/**
 * Параметры адреса /sprints/…?view=days&day=2026-12-29. Неверное значение молча заменяется:
 * страница не падает, а показывает задачи или сегодняшний день.
 */
const sprintQuerySchema = z.object({
  view: z.enum(SPRINT_VIEWS).catch("tasks"),
  day: z.iso.date().nullable().catch(null),
});

export type SprintQuery = z.infer<typeof sprintQuerySchema>;

export function parseSprintQuery(
  searchParams: Record<string, string | string[] | undefined>,
): SprintQuery {
  return sprintQuerySchema.parse(searchParams);
}

/** Адрес вкладки; значения по умолчанию в адрес не пишем. */
export function buildSprintHref(sprintId: string, { view, day }: SprintQuery): string {
  const path = `/sprints/${sprintId}`;
  if (view === "tasks") return path;
  // День есть только у вкладки «По дням».
  return view === "days" && day !== null ? `${path}?view=days&day=${day}` : `${path}?view=${view}`;
}
