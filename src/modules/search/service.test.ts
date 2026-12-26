import { beforeEach, describe, expect, it, vi } from "vitest";

import { SEARCH_LIMIT, searchEverything } from "@/modules/search/service";
import type { TaskWithAssignee } from "@/modules/tasks/repository";
import { searchTasksByTitle } from "@/modules/tasks/repository";
import { searchTeamMembersByName } from "@/modules/team/repository";
import type { TeamMember } from "@/modules/team/schema";

// База подменена: проверяем, когда и с чем сервис идёт в репозитории.
// Настоящий поиск в базе — в search.db.test.ts.

vi.mock("@/modules/tasks/repository", () => ({ searchTasksByTitle: vi.fn() }));
vi.mock("@/modules/team/repository", () => ({ searchTeamMembersByName: vi.fn() }));

const today = "2026-12-10";

const task = (title: string, overrides: Partial<TaskWithAssignee> = {}) =>
  ({
    id: title,
    title,
    status: "todo",
    dueDate: null,
    assigneeName: "Алина Петрова",
    ...overrides,
  }) as TaskWithAssignee;

describe("searchEverything", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(searchTasksByTitle).mockResolvedValue([]);
    vi.mocked(searchTeamMembersByName).mockResolvedValue([]);
  });

  it("пустой запрос ничего не ищет и в базу не ходит", async () => {
    expect(await searchEverything("", today)).toEqual({ tasks: [], people: [] });
    expect(searchTasksByTitle).not.toHaveBeenCalled();
    expect(searchTeamMembersByName).not.toHaveBeenCalled();
  });

  it("ищет задачи и людей по одному разу, с экранированным шаблоном и лимитом", async () => {
    await searchEverything("100%_", today);

    expect(searchTasksByTitle).toHaveBeenCalledOnce();
    expect(searchTasksByTitle).toHaveBeenCalledWith("%100\\%\\_%", SEARCH_LIMIT);
    expect(searchTeamMembersByName).toHaveBeenCalledOnce();
    expect(searchTeamMembersByName).toHaveBeenCalledWith("%100\\%\\_%", SEARCH_LIMIT);
  });

  it("отдаёт задачи со статусом для экрана и исполнителем, людей — с именем", async () => {
    vi.mocked(searchTasksByTitle).mockResolvedValue([
      task("Баг с оплатой", { status: "in_progress", dueDate: "2026-12-01" }),
      task("Экран оплаты", { assigneeName: null }),
    ]);
    vi.mocked(searchTeamMembersByName).mockResolvedValue([
      { id: "m1", fullName: "Олег Платонов" } as TeamMember,
    ]);

    const results = await searchEverything("опл", today);

    expect(results).toEqual({
      tasks: [
        {
          id: "Баг с оплатой",
          title: "Баг с оплатой",
          displayStatus: "overdue",
          assigneeName: "Алина Петрова",
        },
        { id: "Экран оплаты", title: "Экран оплаты", displayStatus: "todo", assigneeName: null },
      ],
      people: [{ id: "m1", fullName: "Олег Платонов" }],
    });
  });

  it("ошибка базы не глотается — контроллер покажет понятный текст", async () => {
    vi.mocked(searchTasksByTitle).mockRejectedValue(new Error("база недоступна"));
    await expect(searchEverything("опл", today)).rejects.toThrow("база недоступна");
  });
});
