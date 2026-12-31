import { getWeekStart, shiftIsoDate, toLocalIsoDate } from "@/lib/date";
import type { NewSprintRow, NewSprintTaskRow } from "@/modules/sprints/schema";
import { demoTaskId, MEMBER_IDS } from "@/seed/demo-data";

/*
 * Демо-спринты «Кварты» по две недели, с понедельника по воскресенье.
 * «Спринт 25» начался в прошлый понедельник: он текущий в любой день запуска seed, и у него уже есть
 * хотя бы неделя истории. «Спринт 24» — две недели до него: задачи взяты из demo-history.ts,
 * две из них закрыли уже после конца спринта, поэтому они не доделаны и перешли в следующий.
 */

const sprint = (n: number) => `a9000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const sprintTask = (n: number) => `aa000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

export const SPRINT_IDS = { closed: sprint(24), current: sprint(25) } as const;

const HOUR_MS = 60 * 60 * 1000;
const SPRINT_DAYS = 14;

const { nikita, artem, maria } = MEMBER_IDS;

/** Номера задач из demo-history.ts, взятых на планировании 24-го. */
const CLOSED_SPRINT_TASKS = [107, 108, 109];
/** Эти появились уже в 24-м: [задача, день спринта]. Добавлены через час после создания. */
const CLOSED_SPRINT_ADDED: [task: number, day: number][] = [
  [110, 0],
  [111, 1],
  [112, 3],
];
/** Не успели закрыть в 24-м. */
const CARRIED_OVER = [111, 112];
/** Взяли на планировании. «Тёмную тему» (5) потом убрали. */
const PLANNED_TASKS = [4, 5, 6, 8, 10];
const REMOVED_TASK = 5;
/**
 * Добавили, когда задачи появились: [задача, сколько часов назад, кто]. Время чуть позже
 * события «создана» в demo-events.ts.
 */
const ADDED_LATER: [task: number, hoursAgo: number, memberId: string][] = [
  [1, 198, nikita],
  [9, 70, nikita],
  [2, 49, maria],
];

export type DemoSprintRows = { sprints: NewSprintRow[]; tasks: NewSprintTaskRow[] };

export function buildSprintRows(now: Date): DemoSprintRows {
  const currentStart = shiftIsoDate(getWeekStart(toLocalIsoDate(now)), -7);
  const closedStart = shiftIsoDate(currentStart, -SPRINT_DAYS);
  const at = (day: string, time: string) => new Date(`${day}T${time}:00`);
  const hoursAgo = (hours: number) => new Date(now.getTime() - hours * HOUR_MS);

  // Планируют в пятницу перед спринтом: к его началу задачи уже на месте.
  const closedPlanning = at(shiftIsoDate(closedStart, -3), "16:00");
  const closedAt = at(shiftIsoDate(currentStart, -3), "15:00");
  const currentPlanning = at(shiftIsoDate(currentStart, -3), "16:00");

  const planned = (sprintId: string, addedAt: Date) => (task: number) => ({
    sprintId,
    taskId: demoTaskId(task),
    addedAt,
    addedById: nikita,
    ...(sprintId === SPRINT_IDS.current && task === REMOVED_TASK
      ? { removedAt: hoursAgo(20), removedById: artem }
      : {}),
  });
  const tasks: Omit<NewSprintTaskRow, "id">[] = [
    ...CLOSED_SPRINT_TASKS.map(planned(SPRINT_IDS.closed, closedPlanning)),
    ...CLOSED_SPRINT_ADDED.map(([task, day]) =>
      planned(SPRINT_IDS.closed, at(shiftIsoDate(closedStart, day), "11:00"))(task),
    ),
    ...[...CARRIED_OVER, ...PLANNED_TASKS].map(planned(SPRINT_IDS.current, currentPlanning)),
    ...ADDED_LATER.map(([task, hours, addedById]) => ({
      sprintId: SPRINT_IDS.current,
      taskId: demoTaskId(task),
      addedAt: hoursAgo(hours),
      addedById,
    })),
  ];

  return {
    sprints: [
      {
        id: SPRINT_IDS.closed,
        title: "Спринт 24",
        goal: "Клиент платит по QR-коду и сразу видит, что оплата прошла.",
        startDate: closedStart,
        endDate: shiftIsoDate(closedStart, SPRINT_DAYS - 1),
        createdById: nikita,
        closedAt,
        closedById: nikita,
        createdAt: closedPlanning,
        updatedAt: closedAt,
      },
      {
        id: SPRINT_IDS.current,
        title: "Спринт 25",
        goal: "Вернуть конверсию оплаты и подготовить релиз 2.0.",
        startDate: currentStart,
        endDate: shiftIsoDate(currentStart, SPRINT_DAYS - 1),
        createdById: nikita,
        createdAt: currentPlanning,
        updatedAt: currentPlanning,
      },
    ],
    tasks: tasks.map((row, index) => ({
      ...row,
      id: sprintTask(index + 1),
      createdAt: row.addedAt,
      updatedAt: row.removedAt ?? row.addedAt,
    })),
  };
}
