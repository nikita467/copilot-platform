import type { DbExecutor } from "@/lib/db/client";
import { listTasksWithAssignee, type TaskWithAssignee } from "@/modules/tasks/repository";
import { sortTasks, toTaskListItem } from "@/modules/tasks/task-list";
import type { TaskListItem } from "@/modules/tasks/types";
import { getBusyHours, getLoadPercent, getRemainingHours, isUnfinished } from "@/modules/team/load";
import { listTeamMembers } from "@/modules/team/repository";
import type { TeamMember } from "@/modules/team/schema";

/** Нагрузка участника: занятые часы по незакрытым задачам и доля от недельной нормы. */
export type MemberLoad = {
  id: string;
  fullName: string;
  busyHours: number;
  capacityHours: number;
  /** null — норма 0 часов: процент не посчитать. */
  percent: number | null;
};

function toMemberLoad(
  { id, fullName, weeklyCapacityHours }: TeamMember,
  memberTasks: TaskWithAssignee[],
): MemberLoad {
  const busyHours = getBusyHours(memberTasks);
  return {
    id,
    fullName,
    busyHours,
    capacityHours: weeklyCapacityHours,
    percent: getLoadPercent(busyHours, weeklyCapacityHours),
  };
}

/**
 * Нагрузка всей команды, по алфавиту.
 * `executor` — транзакция, если решение по этим цифрам принимается в ней же.
 * Нагрузку видят все роли, как и задачи (ADR 0012).
 */
export async function getTeamLoad(executor?: DbExecutor): Promise<MemberLoad[]> {
  // По очереди: в транзакции одно подключение, и одновременные запросы в нём не работают.
  const members = await listTeamMembers(executor);
  const tasks = await listTasksWithAssignee(executor);
  return members.map((member) =>
    toMemberLoad(
      member,
      tasks.filter((task) => task.assigneeId === member.id),
    ),
  );
}

export type MemberWorkload = {
  load: MemberLoad;
  /** Сколько часов ещё свободно. При перегрузе — 0. */
  remainingHours: number;
  /** Незавершённые задачи, ближний срок сверху. Сумма их часов — это load.busyHours. */
  tasks: TaskListItem[];
};

/**
 * Участник, его нагрузка и незавершённые задачи. null — такого участника нет.
 * `today` — YYYY-MM-DD, от неё считается «Просрочено». Права — как у getTeamLoad.
 */
export async function getMemberWorkload(id: string, today: string): Promise<MemberWorkload | null> {
  const [members, allTasks] = await Promise.all([listTeamMembers(), listTasksWithAssignee()]);
  const member = members.find((item) => item.id === id);
  if (!member) return null;

  const unfinished = allTasks.filter((task) => task.assigneeId === id && isUnfinished(task));
  const load = toMemberLoad(member, unfinished);
  const items = unfinished.map((task) => toTaskListItem(task, today));
  return { load, remainingHours: getRemainingHours(load), tasks: sortTasks(items, "due") };
}
