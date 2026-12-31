import type { SprintState } from "@/modules/sprints/types";

type SprintDates = { startDate: string; endDate: string; closedAt: Date | null };

/** Состояние спринта на дату `today` (YYYY-MM-DD). Последний день ещё входит в спринт. */
export function getSprintState(
  { startDate, endDate, closedAt }: SprintDates,
  today: string,
): SprintState {
  if (closedAt !== null) return "closed";
  if (today < startDate) return "planned";
  return today <= endDate ? "active" : "overdue";
}
