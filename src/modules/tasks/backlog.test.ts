import { describe, expect, it } from "vitest";

import { buildBacklog, type BacklogSource } from "@/modules/tasks/backlog";
import type { BacklogItem } from "@/modules/tasks/types";

/** RICE, дающий итог `score`: охват = score, остальное — единицы. */
const rated = (score: number) => ({
  riceReach: score,
  riceImpact: 1,
  riceConfidence: 100,
  riceEffort: 1,
});

const unrated = { riceReach: null, riceImpact: null, riceConfidence: null, riceEffort: null };

function task(title: string, overrides: Partial<BacklogSource> = {}): BacklogSource {
  return {
    id: title,
    title,
    assigneeId: null,
    assigneeName: null,
    estimateHours: null,
    status: "todo",
    dueDate: null,
    ...unrated,
    ...overrides,
  };
}

const titles = (items: BacklogItem[]) => items.map((i) => i.title);
const topPicks = (items: BacklogItem[]) => titles(items.filter((i) => i.isTopPick));

describe("buildBacklog: сортировка", () => {
  it("по RICE по убыванию, места 1…n подряд", () => {
    const backlog = buildBacklog([
      task("Мало", rated(10)),
      task("Много", rated(500)),
      task("Средне", rated(100)),
    ]);
    expect(titles(backlog)).toEqual(["Много", "Средне", "Мало"]);
    expect(backlog.map((i) => i.rank)).toEqual([1, 2, 3]);
    expect(backlog[0].rice.score).toBe(500);
  });

  it("при равном RICE — по названию", () => {
    const backlog = buildBacklog([task("Яблоко", rated(50)), task("Арбуз", rated(50))]);
    expect(titles(backlog)).toEqual(["Арбуз", "Яблоко"]);
  });

  it("только «К выполнению»; просроченная «К выполнению» тоже здесь", () => {
    const backlog = buildBacklog([
      task("В работе", { status: "in_progress", ...rated(900) }),
      task("На ревью", { status: "review" }),
      task("Готово", { status: "done", ...rated(900) }),
      task("Просрочена", { dueDate: "2020-01-01", ...rated(5) }),
      task("Свежая", rated(7)),
    ]);
    expect(titles(backlog)).toEqual(["Свежая", "Просрочена"]);
  });

  it("пустой бэклог, если задач «К выполнению» нет", () => {
    expect(buildBacklog([task("Готово", { status: "done" })])).toEqual([]);
  });

  it("верхние три оценённые — «Сделать первыми»", () => {
    const backlog = buildBacklog([
      task("А", rated(40)),
      task("Б", rated(30)),
      task("В", rated(20)),
      task("Г", rated(10)),
    ]);
    expect(topPicks(backlog)).toEqual(["А", "Б", "В"]);
  });
});

describe("buildBacklog: задачи без RICE", () => {
  it("стоят после всех оценённых, помечены «Нужна оценка» и без итога", () => {
    const backlog = buildBacklog([
      task("Без оценки"),
      task("Оценена", rated(1)),
      task("Частично", { ...unrated, riceReach: 500, riceImpact: 2 }),
    ]);
    expect(titles(backlog)).toEqual(["Оценена", "Без оценки", "Частично"]);
    expect(backlog.map((i) => i.needsEstimate)).toEqual([false, true, true]);
    expect(backlog[1].rice.score).toBeNull();
  });

  it("усилия 0 — оценка неполная", () => {
    const [item] = buildBacklog([task("Ноль усилий", { ...rated(100), riceEffort: 0 })]);
    expect(item.needsEstimate).toBe(true);
  });

  it("не получают «Сделать первыми», даже если стоят в первой тройке", () => {
    const backlog = buildBacklog([task("Оценена", rated(5)), task("Х"), task("Ц")]);
    expect(topPicks(backlog)).toEqual(["Оценена"]);
    expect(backlog.map((i) => i.rank)).toEqual([1, 2, 3]);
  });
});

describe("buildBacklog: пересчёт после изменения RICE", () => {
  const before = [
    task("Первая", rated(300)),
    task("Вторая", rated(200)),
    task("Третья", rated(100)),
    task("Без оценки"),
  ];

  it("оценка выше всех поднимает задачу на первое место, бывшая третья теряет метку", () => {
    expect(topPicks(buildBacklog(before))).toEqual(["Первая", "Вторая", "Третья"]);

    const after = before.map((t) => (t.title === "Без оценки" ? { ...t, ...rated(1000) } : t));
    const backlog = buildBacklog(after);

    expect(titles(backlog)).toEqual(["Без оценки", "Первая", "Вторая", "Третья"]);
    expect(backlog[0]).toMatchObject({ rank: 1, isTopPick: true, needsEstimate: false });
    expect(topPicks(backlog)).toEqual(["Без оценки", "Первая", "Вторая"]);
  });

  it("оценку стёрли — задача уезжает в конец с «Нужна оценка»", () => {
    const after = before.map((t) => (t.title === "Первая" ? { ...t, ...unrated } : t));
    const backlog = buildBacklog(after);

    expect(titles(backlog)).toEqual(["Вторая", "Третья", "Без оценки", "Первая"]);
    expect(backlog[3]).toMatchObject({ rank: 4, needsEstimate: true, isTopPick: false });
    expect(topPicks(backlog)).toEqual(["Вторая", "Третья"]);
  });
});
