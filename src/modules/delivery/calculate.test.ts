import { describe, expect, it } from "vitest";

import type { StatusChange } from "@/modules/audit/types";
import { calculateDelivery, type DeliveryTask } from "@/modules/delivery/calculate";

// Вторник. Шесть полных недель: с понедельника 16 ноября по воскресенье 27 декабря.
const TODAY = "2026-12-29";
const LAST_WEEK = "2026-12-21";

/** Местное время: по нему же код относит событие к неделе. */
const at = (day: string, time = "12:00") => new Date(`${day}T${time}:00`);
const change = (entityId: string, status: string, day: string, time?: string): StatusChange => ({
  entityId,
  status,
  at: at(day, time),
});
const task = (
  id: string,
  status: DeliveryTask["status"] = "done",
  estimateHours: number | null = 10,
): DeliveryTask => ({ id, status, estimateHours });

/** Журнал ведётся давно: все шесть недель известны. */
const LONG_AGO = change("old", "todo", "2026-10-01");

const calculate = (tasks: DeliveryTask[], changes: StatusChange[]) =>
  calculateDelivery(
    tasks,
    [...changes].sort((a, b) => a.at.getTime() - b.at.getTime()),
    TODAY,
  );

/** По одной закрытой задаче в неделю, от старой недели к новой; 0 — ничего не закрыли. */
function closedByWeek(hours: number[]) {
  const mondays = ["11-16", "11-23", "11-30", "12-07", "12-14", "12-21"].slice(-hours.length);
  const closed = hours.flatMap((value, index) =>
    value === 0 ? [] : [{ id: `w${index}`, value, day: `2026-${mondays[index]}` }],
  );
  return {
    tasks: closed.map(({ id, value }) => task(id, "done", value)),
    changes: closed.map(({ id, day }) => change(id, "done", day)),
  };
}

describe("velocity", () => {
  it("шесть полных недель, границы — понедельник 00:00 и воскресенье 23:59, текущая не входит", () => {
    const { weeks } = calculate(
      [task("mon"), task("sun", "done", 5), task("before"), task("now")],
      [
        LONG_AGO,
        change("before", "done", "2026-12-20", "23:59"),
        change("mon", "done", LAST_WEEK, "00:00"),
        change("sun", "done", "2026-12-27", "23:59"),
        change("now", "done", "2026-12-28", "00:00"),
      ],
    );
    expect(weeks).toHaveLength(6);
    expect(weeks[0].weekStart).toBe("2026-11-16");
    expect(weeks.at(-2)).toEqual({
      weekStart: "2026-12-14",
      tasks: 1,
      hours: 10,
      unestimated: 0,
    });
    expect(weeks.at(-1)).toEqual({ weekStart: LAST_WEEK, tasks: 2, hours: 15, unestimated: 0 });
  });

  it("неделя без закрытых задач — ноль, а не пропуск, и входит в среднее", () => {
    const { tasks, changes } = closedByWeek([12, 0, 12, 0, 12, 0]);
    const { weeks, averageHours } = calculate(tasks, [LONG_AGO, ...changes]);
    expect(weeks.map(({ hours }) => hours)).toEqual([12, 0, 12, 0, 12, 0]);
    expect(averageHours).toBe(6);
  });

  it("задачу вернули из «Готово» и закрыли снова — один раз, в последней неделе", () => {
    const changes = [
      LONG_AGO,
      change("a", "done", "2026-12-08"),
      change("a", "in_progress", "2026-12-15"),
      change("a", "done", "2026-12-22"),
    ];
    const { weeks } = calculate([task("a")], changes);
    expect(weeks.map(({ tasks }) => tasks)).toEqual([0, 0, 0, 0, 0, 1]);
    // Вернули и не закрыли — не считается вовсе.
    const reopened = calculate([task("a", "in_progress")], changes.slice(0, 3));
    expect(reopened.weeks.every(({ tasks }) => tasks === 0)).toBe(true);
  });

  it("закрытая задача без оценки: в задачах есть, в часах нет, и это видно", () => {
    const { weeks } = calculate(
      [task("a", "done", null)],
      [LONG_AGO, change("a", "done", "2026-12-22")],
    );
    expect(weeks.at(-1)).toMatchObject({ tasks: 1, hours: 0, unestimated: 1 });
  });

  it("готова, но перехода в журнале нет — дата неизвестна, задача не входит", () => {
    const { weeks, cycleTime } = calculate([task("a")], [LONG_AGO]);
    expect(weeks.every(({ tasks }) => tasks === 0)).toBe(true);
    expect(cycleTime).toBeNull();
  });

  it("недели до начала журнала и неделя, где он начался, не показываются", () => {
    // Среда: неделя 7 декабря неполная.
    const { weeks } = calculate([], [change("a", "todo", "2026-12-09")]);
    expect(weeks.map(({ weekStart }) => weekStart)).toEqual(["2026-12-14", LAST_WEEK]);
    expect(calculate([], [])).toMatchObject({ weeks: [], averageHours: null });
  });
});

describe("cycle time", () => {
  const cycle = (id: string, from: string, to: string) => [
    change(id, "in_progress", from),
    change(id, "done", to),
  ];

  it("медиана: одна долгая задача её не искажает", () => {
    const { cycleTime } = calculate(
      [task("a"), task("b"), task("long")],
      [
        LONG_AGO,
        ...cycle("a", "2026-12-21", "2026-12-23"),
        ...cycle("b", "2026-12-21", "2026-12-24"),
        ...cycle("long", "2026-11-02", "2026-12-24"),
      ],
    );
    expect(cycleTime).toEqual({ medianDays: 3, count: 3 });
  });

  it("чётное число задач — среднее двух средних; начало — первый переход «В работе»", () => {
    const { cycleTime } = calculate(
      [task("a"), task("b")],
      [
        LONG_AGO,
        ...cycle("a", "2026-12-21", "2026-12-23"),
        change("b", "in_progress", "2026-12-15"),
        change("b", "review", "2026-12-16"),
        ...cycle("b", "2026-12-18", "2026-12-22"),
      ],
    );
    expect(cycleTime).toEqual({ medianDays: 4.5, count: 2 });
  });

  it("без «В работе» и закрытые на текущей неделе не входят", () => {
    const { cycleTime } = calculate(
      [task("skipped"), task("now")],
      [
        LONG_AGO,
        change("skipped", "done", "2026-12-22"),
        ...cycle("now", "2026-12-21", "2026-12-28"),
      ],
    );
    expect(cycleTime).toBeNull();
  });
});

describe("прогноз", () => {
  const forecast = (hours: number[], open: DeliveryTask[], start = LONG_AGO) => {
    const { tasks, changes } = closedByWeek(hours);
    return calculate([...tasks, ...open], [start, ...changes]).forecast;
  };

  it("диапазон: лучшая и худшая половина недель, вверх до целой", () => {
    const open = [task("x", "todo", 61), task("y", "review", 40), task("z", "todo", null)];
    expect(forecast([10, 30, 20, 40, 20, 30], open)).toEqual({
      kind: "range",
      from: 4, // 101 ÷ 33,3
      to: 7, // 101 ÷ 16,7
      remainingHours: 101,
      unestimated: 1,
    });
  });

  it("в худшие недели ничего не закрыли — верхней границы нет", () => {
    expect(forecast([0, 0, 0, 20, 20, 20], [task("x", "todo", 40)])).toMatchObject({
      from: 2,
      to: null,
    });
  });

  it("меньше четырёх полных недель — мало истории, четыре — уже достаточно", () => {
    const open = [task("x", "todo", 40)];
    const threeWeeks = change("s", "todo", "2026-12-07");
    const fourWeeks = change("s", "todo", "2026-11-30");
    expect(forecast([10, 10, 10], open, threeWeeks)).toEqual({ kind: "not_enough_history" });
    expect(forecast([10, 10, 10, 10], open, fourWeeks)).toMatchObject({ from: 4, to: 4 });
  });

  it("нечего делить или не на что делить — прогноза нет, и причина названа", () => {
    expect(forecast([10, 10, 10, 10, 10, 10], [])).toEqual({ kind: "nothing_left" });
    expect(forecast([10, 10, 10, 10, 10, 10], [task("x", "todo", null)])).toEqual({
      kind: "no_estimates",
    });
    expect(forecast([0, 0, 0, 0, 0, 0], [task("x", "todo")])).toEqual({ kind: "no_pace" });
  });
});
