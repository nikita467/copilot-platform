import { toContainsPattern } from "@/modules/search/like-pattern";
import { EMPTY_SEARCH_RESULTS, type SearchResults } from "@/modules/search/types";
import { searchTasksByTitle } from "@/modules/tasks/repository";
import { getDisplayStatus } from "@/modules/tasks/task-status";
import { searchTeamMembersByName } from "@/modules/team/repository";

/** Сколько результатов каждой группы показывать. Остальное — уточнить запрос. */
export const SEARCH_LIMIT = 5;

/**
 * Поиск задач по названию и людей по имени, без учёта регистра.
 * `query` уже проверен схемой и обрезан. Пустой запрос ничего не ищет и в базу не ходит.
 * `today` — YYYY-MM-DD, от неё считается «Просрочено».
 * Искать могут все роли, как и смотреть список (ADR 0012).
 */
export async function searchEverything(query: string, today: string): Promise<SearchResults> {
  if (query === "") return EMPTY_SEARCH_RESULTS;

  const pattern = toContainsPattern(query);
  const [tasks, people] = await Promise.all([
    searchTasksByTitle(pattern, SEARCH_LIMIT),
    searchTeamMembersByName(pattern, SEARCH_LIMIT),
  ]);

  return {
    tasks: tasks.map((task) => ({
      id: task.id,
      title: task.title,
      displayStatus: getDisplayStatus(task, today),
      assigneeName: task.assigneeName,
    })),
    people: people.map(({ id, fullName }) => ({ id, fullName })),
  };
}
