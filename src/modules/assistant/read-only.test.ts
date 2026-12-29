import { beforeEach, describe, expect, it, vi } from "vitest";

import { getAssistant } from "@/modules/assistant/service";
import { ASSISTANT_SCENARIOS } from "@/modules/assistant/types";
import { shiftIsoDate, toLocalIsoDate } from "@/lib/date";
import * as auditRepository from "@/modules/audit/repository";
import * as metricsRepository from "@/modules/metrics/repository";
import * as notificationsRepository from "@/modules/notifications/repository";
import * as tasksRepository from "@/modules/tasks/repository";
import * as teamRepository from "@/modules/team/repository";

// Ассистент не меняет данные. Здесь подменены все репозитории (единственное место с запросами)
// и транзакции: записи в сервисах идут через withTransaction. Проверка на базе — в assistant.db.test.ts.

const withTransaction = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db/client", () => ({ getDb: vi.fn(), withTransaction }));
vi.mock("@/modules/audit/repository");
vi.mock("@/modules/metrics/repository");
vi.mock("@/modules/notifications/repository");
vi.mock("@/modules/tasks/repository");
vi.mock("@/modules/team/repository");

/** Функции, которые ассистенту можно вызвать. Всё остальное, в том числе новое, — запрещено. */
const ALLOWED = [
  "selectAuditEventsSince",
  "selectDailyTotals",
  "listTasksWithAssignee",
  "listTeamMembers",
];

const repositories = [
  auditRepository,
  metricsRepository,
  notificationsRepository,
  tasksRepository,
  teamRepository,
];

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(auditRepository.selectAuditEventsSince).mockResolvedValue([]);
  vi.mocked(metricsRepository.selectDailyTotals).mockResolvedValue(
    // Девять одинаковых недель: было 62%, вчера стало 51%.
    Array.from({ length: 63 }, (_, index) => ({
      product: "payments" as const,
      day: shiftIsoDate(toLocalIsoDate(new Date()), -index - 1),
      days: 1,
      opened: 100,
      submitted: 65,
      succeeded: index === 0 ? 51 : 62,
      amountRub: 1000,
      refunded: 1,
      fastCredited: 0,
    })),
  );
  vi.mocked(tasksRepository.listTasksWithAssignee).mockResolvedValue([]);
  vi.mocked(teamRepository.listTeamMembers).mockResolvedValue([]);
});

describe("ассистент только читает", () => {
  it.each(ASSISTANT_SCENARIOS)(
    "%s: вызваны только разрешённые функции чтения",
    async (scenario) => {
      await getAssistant().answer(scenario, { now: new Date(), memberId: "me" });

      const called = repositories
        .flatMap((repository) => Object.entries(repository))
        .filter(([, fn]) => vi.isMockFunction(fn) && fn.mock.calls.length > 0)
        .map(([name]) => name);
      expect(called.length).toBeGreaterThan(0);
      expect(called.filter((name) => !ALLOWED.includes(name))).toEqual([]);
      expect(withTransaction).not.toHaveBeenCalled();
    },
  );
});
