import { describe, expect, it } from "vitest";

import {
  type BurndownLink,
  getBurndownStart,
  getSprintBurndown,
  getWorkdays,
} from "@/modules/sprints/sprint-burndown";
import type { TaskChange } from "@/modules/sprints/sprint-tasks";

// 7 декабря 2026 — понедельник, 20-е — воскресенье: десять рабочих дней.
const OPEN = { startDate: "2026-12-07", endDate: "2026-12-20", closedAt: null };
const TODAY = "2026-12-15";
const at = (day: number, hour = 12, minute = 0, second = 0, ms = 0) =>
  new Date(2026, 11, day, hour, minute, second, ms);

const link = (change: Partial<BurndownLink> = {}): BurndownLink => ({
  taskId: "t1",
  status: "todo",
  estimateHours: 10,
  addedAt: at(4),
  removedAt: null,
  ...change,
});
const change = (createdAt: Date, before: Record<string, unknown>, entityId = "t1"): TaskChange => ({
  entityId,
  createdAt,
  before,
});
const build = (
  links: BurndownLink[],
  changes: TaskChange[] = [],
  sprint: Parameters<typeof getSprintBurndown>[0] = OPEN,
  today = TODAY,
) => getSprintBurndown(sprint, today, { links, changes });
type Result = ReturnType<typeof build>;
const dayOf = ({ days }: Result, day: number) =>
  days.find(({ date }) => date === `2026-12-${String(day).padStart(2, "0")}`);
/** [взято сразу, добавлено] на конец дня. */
const leftOn = (result: Result, day: number) => {
  const left = dayOf(result, day)?.left;
  return left ? [left.planned, left.added] : null;
};

describe("рабочие дни и план", () => {
  it("выходных нет, план убывает поровну до нуля в последний рабочий день", () => {
    const { days, planned } = build([link({ estimateHours: 40 })]);
    expect(days.map(({ date }) => Number(date.slice(8)))).toEqual([
      7, 8, 9, 10, 11, 14, 15, 16, 17, 18,
    ]);
    expect(planned).toEqual({ tasks: 1, hours: 40 });
    expect(days.map(({ plan }) => Math.round(plan!))).toEqual([
      36, 32, 28, 24, 20, 16, 12, 8, 4, 0,
    ]);
  });

  it("разные даты: с середины недели, через Новый год, один день, одни выходные", () => {
    expect(getWorkdays("2026-12-09", "2026-12-15")).toEqual([
      "2026-12-09",
      "2026-12-10",
      "2026-12-11",
      "2026-12-14",
      "2026-12-15",
    ]);
    expect(getWorkdays("2026-12-31", "2027-01-04")).toEqual([
      "2026-12-31",
      "2027-01-01",
      "2027-01-04",
    ]);
    expect(getWorkdays("2026-12-11", "2026-12-11")).toEqual(["2026-12-11"]);
    expect(getWorkdays("2026-12-12", "2026-12-13")).toEqual([]);
    const oneDay = { startDate: "2026-12-11", endDate: "2026-12-11", closedAt: null };
    expect(build([link()], [], oneDay).days).toMatchObject([{ plan: 0, left: { planned: 10 } }]);
  });

  it("готовое до начала спринта в план не входит", () => {
    const links = [link({ status: "done" }), link({ taskId: "t2", estimateHours: 5 })];
    const result = build(links, [change(at(6, 15), { status: "in_progress" })]);
    expect(result.planned).toEqual({ tasks: 1, hours: 5 });
    expect(leftOn(result, 7)).toEqual([5, 0]);
  });

  it("закрытое в первый же день входит в план, но не в остаток", () => {
    const result = build([link({ status: "done" })], [change(at(7), { status: "todo" })]);
    expect(result.planned.hours).toBe(10);
    expect(leftOn(result, 7)).toEqual([0, 0]);
  });
});

describe("остаток на конец дня", () => {
  it("граница — полночь: последняя миллисекунда ещё этого дня, ноль часов уже следующего", () => {
    const doneAt = (moment: Date) =>
      build([link({ status: "done" })], [change(moment, { status: "review" })]);
    expect(leftOn(doneAt(at(9, 23, 59, 59, 999)), 9)).toEqual([0, 0]);
    expect(leftOn(doneAt(at(10, 0)), 9)).toEqual([10, 0]);
    expect(leftOn(doneAt(at(10, 0)), 10)).toEqual([0, 0]);
  });

  it("закрытое в выходной видно с понедельника", () => {
    const result = build([link({ status: "done" })], [change(at(12), { status: "review" })]);
    expect(leftOn(result, 11)).toEqual([10, 0]);
    expect(leftOn(result, 14)).toEqual([0, 0]);
  });

  it("начатая задача считается целиком до «Готово»", () => {
    const result = build(
      [link({ status: "done" })],
      [
        change(at(8), { status: "todo" }),
        change(at(9), { status: "in_progress" }),
        change(at(10), { status: "review" }),
      ],
    );
    expect([7, 8, 9, 10].map((day) => leftOn(result, day)?.[0])).toEqual([10, 10, 10, 0]);
  });

  it("вернули из «Готово» — часы возвращаются", () => {
    const result = build(
      [link({ status: "in_progress" })],
      [change(at(8), { status: "in_progress" }), change(at(10), { status: "done" })],
    );
    expect([7, 8, 9, 10, 11].map((day) => leftOn(result, day)?.[0])).toEqual([10, 0, 0, 10, 10]);
    expect(result.now.planned).toBe(10);
  });

  it("оценка — та, что была в этот день; план от новой оценки не меняется", () => {
    const result = build([link({ estimateHours: 16 })], [change(at(9), { estimateHours: 10 })]);
    expect([8, 9].map((day) => leftOn(result, day)?.[0])).toEqual([10, 16]);
    expect(result.planned.hours).toBe(10);
  });

  it("сегодня — остаток на сейчас, для будущих дней факта нет", () => {
    const { days } = build([link()]);
    expect(days.map(({ kind, left }) => [kind, left !== null])).toEqual([
      ...Array(6).fill(["past", true]),
      ["today", true],
      ...Array(3).fill(["future", false]),
    ]);
  });
});

describe("добавленные и убранные", () => {
  it("добавленная в первый день — план, на следующий — по ходу и отдельно", () => {
    const result = build([
      link({ addedAt: at(7, 23, 59) }),
      link({ taskId: "t2", estimateHours: 6, addedAt: at(8, 0) }),
    ]);
    expect(leftOn(result, 7)).toEqual([10, 0]);
    expect(leftOn(result, 8)).toEqual([10, 6]);
    expect(result.planned).toEqual({ tasks: 1, hours: 10 });
    expect(result.added).toEqual({ tasks: 1, hours: 6 });
  });

  it("добавленная остаётся в счёте, когда она уже готова", () => {
    const result = build(
      [link({ status: "done", addedAt: at(8) })],
      [change(at(10), { status: "todo" })],
    );
    expect(result.added).toEqual({ tasks: 1, hours: 10 });
    expect([8, 9, 10].map((day) => leftOn(result, day)?.[1])).toEqual([10, 10, 0]);
  });

  it("убранная пропадает из остатка, и об этом сказано отдельно; план прежний", () => {
    const result = build([link({ removedAt: at(9) }), link({ taskId: "t2", estimateHours: 5 })]);
    expect([8, 9].map((day) => leftOn(result, day)?.[0])).toEqual([15, 5]);
    expect(result.removed).toEqual({ tasks: 1, hours: 10 });
    expect(result.planned.hours).toBe(15);
  });

  it("убранную в первый день, готовую и возвращённую убранной не считаем", () => {
    const none = { tasks: 0, hours: 0 };
    const planning = build([link({ removedAt: at(7) })]);
    expect([planning.removed, planning.planned]).toEqual([none, none]);
    expect(build([link({ status: "done", removedAt: at(9) })]).removed).toEqual(none);

    const returned = build([link({ removedAt: at(8) }), link({ addedAt: at(10) })]);
    expect(returned.removed).toEqual(none);
    expect(returned.added).toEqual({ tasks: 1, hours: 10 });
    expect([7, 8, 9, 10].map((day) => leftOn(returned, day))).toEqual([
      [10, 0],
      [0, 0],
      [0, 0],
      [0, 10],
    ]);
  });
});

describe("задачи без оценки", () => {
  it("в часы не входят, их число видно", () => {
    const result = build([link(), link({ taskId: "t2", estimateHours: null })]);
    expect(dayOf(result, 8)?.left).toEqual({ planned: 10, added: 0, unestimated: 1 });
    expect(result.unestimated).toBe(1);
    expect(result.planned).toEqual({ tasks: 2, hours: 10 });
  });

  it("оценили позже: до этого дня часов нет, но задача посчитана как неучтённая", () => {
    const result = build([link()], [change(at(9), { estimateHours: null })]);
    expect(leftOn(result, 8)).toEqual([0, 0]);
    expect(leftOn(result, 9)).toEqual([10, 0]);
    expect(result).toMatchObject({ unestimated: 1, now: { unestimated: 0 } });
  });

  it("оценок нет ни у одной взятой — плана нет, а не ноль", () => {
    const result = build([link({ estimateHours: null })]);
    expect(result.days.every(({ plan }) => plan === null)).toBe(true);
  });
});

describe("закрытый, будущий и просроченный спринт", () => {
  it("закрытый: остаток на момент закрытия, дальше факта нет, поздние правки не видны", () => {
    const closed = { ...OPEN, closedAt: at(16, 15) };
    const result = build(
      [link({ status: "done" })],
      [change(at(16, 18), { status: "review" })],
      closed,
      "2026-12-31",
    );
    expect(leftOn(result, 16)).toEqual([10, 0]);
    expect(leftOn(result, 17)).toBeNull();
    expect(dayOf(result, 17)?.plan).toBeCloseTo(1);
    expect(result.now.planned).toBe(10);
  });

  it("закрытый до начала: журнал нужен с закрытия, факта нет", () => {
    const closed = { ...OPEN, closedAt: at(5) };
    expect(getBurndownStart(closed)).toEqual(at(5));
    expect(getBurndownStart(OPEN)).toEqual(at(6, 23, 59, 59, 999));
    const result = build([link({ status: "done" })], [change(at(6), { status: "todo" })], closed);
    expect(result.days.every(({ left }) => left === null)).toBe(true);
    expect(result.planned.hours).toBe(10);
  });

  it("будущий: есть только план из задач, которые уже взяли", () => {
    const result = build([link({ addedAt: at(2) })], [], OPEN, "2026-12-03");
    expect(result.days.every(({ left, plan }) => left === null && plan !== null)).toBe(true);
    expect(result).toMatchObject({ planned: { hours: 10 }, now: { planned: 10 } });
  });

  it("просроченный: сделанное после последнего дня видно только в остатке на сейчас", () => {
    const result = build(
      [link({ status: "done" })],
      [change(at(22), { status: "review" })],
      OPEN,
      "2026-12-23",
    );
    expect(leftOn(result, 18)).toEqual([10, 0]);
    expect(result.now.planned).toBe(0);
  });

  it("пустой спринт", () => {
    expect(build([])).toMatchObject({
      planned: { tasks: 0, hours: 0 },
      now: { planned: 0, added: 0, unestimated: 0 },
      unestimated: 0,
    });
  });
});
