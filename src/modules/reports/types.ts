import type { MetricTrend } from "@/modules/metrics/types";
import type { RoomResult } from "@/modules/rooms/types";
import type { TaskStatus } from "@/modules/tasks/task-status";
import type { TaskListItem } from "@/modules/tasks/types";
import type { MemberLoad } from "@/modules/team/service";

/** Отчёт за неделю: одни и те же данные для страницы и PDF. */
export type WeeklyReport = {
  /** Первый и последний день, YYYY-MM-DD. */
  period: { from: string; to: string };
  tasks: {
    total: number;
    /** По статусу в базе. Просроченные тоже здесь, в своих статусах. */
    byStatus: { status: TaskStatus; count: number }[];
    /** Самые давние сверху. */
    overdue: TaskListItem[];
    created: TaskListItem[];
    closed: TaskListItem[];
  };
  load: MemberLoad[];
  /** null — данных о конверсии ещё нет. */
  conversion: MetricTrend | null;
  /** Комнаты, в которых за неделю что-то решили. */
  rooms: RoomResult[];
};
