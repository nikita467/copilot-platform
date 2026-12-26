import { describe, expect, it } from "vitest";

import { suggestReassignments } from "@/modules/assistant/suggest-reassignment";
import type { BacklogItem } from "@/modules/tasks/types";
import type { MemberLoad } from "@/modules/team/service";

const member = (id: string, busyHours: number, capacityHours = 10): MemberLoad => ({
  id,
  fullName: id,
  busyHours,
  capacityHours,
  percent: capacityHours === 0 ? null : busyHours * (100 / capacityHours),
});

const task = (id: string, assigneeId: string, estimateHours: number | null) =>
  ({ id, title: id, assigneeId, estimateHours }) as BacklogItem;

const moves = (load: MemberLoad[], backlog: BacklogItem[]) =>
  suggestReassignments(load, backlog).map(({ task, from, to }) => [task.id, from.id, to.id]);

describe("suggestReassignments", () => {
  it("берёт последнюю задачу бэклога и самого свободного", () => {
    const load = [member("a", 12), member("b", 5), member("c", 3)];
    const backlog = [task("важная", "a", 3), task("неважная", "a", 3)];
    expect(moves(load, backlog)).toEqual([["неважная", "a", "c"]]);
  });

  it("пропускает задачу, которая не снимает перегруз, и задачу без оценки", () => {
    const load = [member("a", 14), member("b", 0)];
    const backlog = [task("большая", "a", 5), task("малая", "a", 1), task("без оценки", "a", null)];
    expect(moves(load, backlog)).toEqual([["большая", "a", "b"]]);
  });

  it("не отдаёт человеку с нулевой нормой", () => {
    expect(moves([member("a", 12), member("b", 0, 0)], [task("t", "a", 3)])).toEqual([]);
  });

  it("второе предложение учитывает первое: один человек не получит обе задачи", () => {
    const load = [member("a", 14), member("b", 14), member("c", 0), member("d", 4)];
    const backlog = [task("t1", "a", 6), task("t2", "b", 6)];
    expect(moves(load, backlog)).toEqual([
      ["t1", "a", "c"],
      ["t2", "b", "d"],
    ]);
  });
});
