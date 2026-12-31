import { describe, expect, it } from "vitest";

import {
  getDayEnd,
  getSprintDay,
  pickSprintDay,
  type SprintDayLink,
} from "@/modules/sprints/sprint-day";
import type { TaskChange } from "@/modules/sprints/sprint-tasks";

const TODAY = "2026-12-15";
const at = (day: number, hour = 12, minute = 0) => new Date(2026, 11, day, hour, minute);
const OPEN = { startDate: "2026-12-07", endDate: "2026-12-20", closedAt: null };
const NAMES: Record<string, string> = { a: "Алина", b: "Борис" };

const link = (change: Partial<SprintDayLink> = {}): SprintDayLink => ({
  taskId: "t1",
  title: "Экран оплаты",
  status: "done",
  assigneeId: "a",
  dueDate: null,
  addedAt: at(4),
  removedAt: null,
  ...change,
});
const change = (createdAt: Date, before: Record<string, unknown>, entityId = "t1"): TaskChange => ({
  entityId,
  createdAt,
  before,
});
/** Взята 8-го, на ревью 9-го, готова 10-го. */
const HISTORY = [
  change(at(10), { status: "review" }),
  change(at(8), { status: "todo" }),
  change(at(9), { status: "in_progress" }),
];

function peopleOn(
  day: number,
  links: SprintDayLink[],
  changes: TaskChange[] = [],
  closedAt: Date | null = null,
) {
  const date = `2026-12-${String(day).padStart(2, "0")}`;
  return getSprintDay({ closedAt }, date, TODAY, { links, changes, nameOf: (id) => NAMES[id] });
}
/** Коротко: «Имя: задача [статус] события». */
const brief = (...args: Parameters<typeof peopleOn>) =>
  peopleOn(...args).people.map(({ name, tasks }) => [
    name,
    ...tasks.map(({ status, events }) =>
      [status, ...events.map((e) => (e.type === "status" ? `→${e.status}` : e.type))].join(" "),
    ),
  ]);

describe("прошедший день", () => {
  it("работа — «В работе» и «На ревью», до начала и после «Готово» её нет", () => {
    expect(brief(7, [link()], HISTORY)).toEqual([["Алина"]]);
    expect(brief(8, [link()], HISTORY)).toEqual([["Алина", "in_progress →in_progress"]]);
    expect(brief(9, [link()], HISTORY)).toEqual([["Алина", "review →review"]]);
    expect(brief(10, [link()], HISTORY)).toEqual([["Алина", "done →done"]]);
    expect(brief(11, [link()], HISTORY)).toEqual([["Алина"]]);
  });

  it("день без событий: задача всё ещё в работе", () => {
    const task = link({ status: "in_progress" });
    expect(brief(12, [task], [change(at(8), { status: "todo" })])).toEqual([
      ["Алина", "in_progress"],
    ]);
  });

  it("граница дня: 23:59 — этот день, 00:00 — следующий", () => {
    const task = link({ status: "in_progress" });
    const lateNight = [change(at(8, 23, 59), { status: "todo" })];
    const midnight = [change(at(9, 0, 0), { status: "todo" })];
    expect(brief(8, [task], lateNight)).toEqual([["Алина", "in_progress →in_progress"]]);
    expect(brief(9, [task], lateNight)).toEqual([["Алина", "in_progress"]]);
    expect(brief(8, [task], midnight)).toEqual([["Алина"]]);
    expect(brief(9, [task], midnight)).toEqual([["Алина", "in_progress →in_progress"]]);
  });

  it("вернули из «Готово» и закрыли снова", () => {
    const changes = [change(at(10), { status: "done" }), change(at(11), { status: "in_progress" })];
    expect(brief(9, [link()], changes)).toEqual([["Алина"]]);
    expect(brief(10, [link()], changes)).toEqual([["Алина", "in_progress →in_progress"]]);
    expect(brief(11, [link()], changes)).toEqual([["Алина", "done →done"]]);
  });

  it("передали другому: до этого дня — прежний человек, в этот день — оба", () => {
    const task = link({ status: "in_progress", assigneeId: "b" });
    const changes = [change(at(9), { assigneeId: "a" })];
    expect(brief(8, [task], changes)).toEqual([["Алина", "in_progress"]]);
    expect(brief(9, [task], changes)).toEqual([
      ["Алина", "in_progress"],
      ["Борис", "in_progress assignee"],
    ]);
    expect(brief(10, [task], changes)).toEqual([["Борис", "in_progress"]]);
  });

  it("убранная видна, пока была в спринте; добавленная — со своего дня", () => {
    const task = link({ status: "in_progress", addedAt: at(8), removedAt: at(10) });
    expect(brief(7, [task])).toEqual([]);
    expect(brief(8, [task])).toEqual([["Алина", "in_progress added"]]);
    expect(brief(10, [task])).toEqual([["Алина", "in_progress removed"]]);
    expect(brief(11, [task])).toEqual([]);
  });

  it("изменения после того, как задачу убрали, к спринту не относятся", () => {
    const task = link({ removedAt: at(10, 10) });
    expect(brief(10, [task], [change(at(10, 15), { status: "in_progress" })])).toEqual([
      ["Алина", "in_progress removed"],
    ]);
  });

  it("убрали и вернули в тот же день — одна строка", () => {
    const first = link({ status: "todo", removedAt: at(9, 10) });
    const second = link({ status: "todo", addedAt: at(9, 11) });
    expect(brief(9, [second, first])).toEqual([["Алина", "todo removed added"]]);
  });

  it("без исполнителя — в конце и только если есть работа", () => {
    const free = link({ taskId: "t2", assigneeId: null, status: "in_progress" });
    expect(brief(8, [free, link({ status: "todo" })])).toEqual([["Алина"], [null, "in_progress"]]);
    expect(brief(8, [link({ assigneeId: null, status: "todo" })])).toEqual([]);
  });
});

describe("сегодня и будущее", () => {
  const due = (day: number, fields: Partial<SprintDayLink> = {}) =>
    link({ status: "todo", dueDate: `2026-12-${day}`, ...fields });

  it("сегодня: и работа, и сроки", () => {
    const { kind, people } = peopleOn(15, [due(15)]);
    expect(kind).toBe("today");
    expect(people[0].tasks).toMatchObject([{ status: "todo", due: true, events: [] }]);
    expect(brief(15, [due(15, { status: "done" })])).toEqual([["Алина"]]);
    expect(brief(14, [due(14)])).toEqual([["Алина"]]);
  });

  it("впереди: только сроки незавершённых задач, которые ещё в спринте", () => {
    expect(peopleOn(18, [due(18)])).toMatchObject({
      kind: "future",
      people: [{ name: "Алина", tasks: [{ due: true }] }],
    });
    const others = [
      due(17),
      due(18, { status: "done" }),
      due(18, { removedAt: at(10) }),
      link({ status: "in_progress" }),
    ];
    expect(brief(18, others)).toEqual([]);
  });
});

describe("закрытый спринт", () => {
  const closedAt = at(14, 15);

  it("в день закрытия — до закрытия, потом пусто", () => {
    const task = link({ status: "done", dueDate: "2026-12-14" });
    const changes = [change(at(14, 16), { status: "in_progress" })];
    expect(brief(14, [task], changes, closedAt)).toEqual([["Алина", "in_progress"]]);
    expect(peopleOn(14, [task], changes, closedAt).kind).toBe("past");
    expect(peopleOn(15, [task], changes, closedAt)).toMatchObject({ kind: "closed", people: [] });
  });
});

describe("pickSprintDay", () => {
  it("день из адреса — только из спринта", () => {
    expect(pickSprintDay(OPEN, "2026-12-07", TODAY)).toBe("2026-12-07");
    expect(pickSprintDay(OPEN, "2026-12-20", TODAY)).toBe("2026-12-20");
    expect(pickSprintDay(OPEN, "2026-12-21", TODAY)).toBe(TODAY);
    expect(pickSprintDay(OPEN, null, TODAY)).toBe(TODAY);
  });

  it("не начался — первый день, просрочен — последний, закрыт — день закрытия", () => {
    expect(pickSprintDay(OPEN, null, "2026-12-01")).toBe("2026-12-07");
    expect(pickSprintDay(OPEN, null, "2026-12-30")).toBe("2026-12-20");
    expect(pickSprintDay({ ...OPEN, closedAt: at(14) }, null, TODAY)).toBe("2026-12-14");
  });
});

it("getDayEnd — последняя миллисекунда дня", () => {
  expect(getDayEnd("2026-12-31")).toEqual(new Date(2026, 11, 31, 23, 59, 59, 999));
});
