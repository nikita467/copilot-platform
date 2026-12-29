import { describe, expect, it } from "vitest";

import {
  buildAssigneeTasksHref,
  buildTaskListHref,
  isJustCreated,
  parseTaskListQuery,
} from "./query";

describe("isJustCreated", () => {
  it("только ?created=1 включает сообщение «Задача создана»", () => {
    expect(isJustCreated({ created: "1" })).toBe(true);
    expect(isJustCreated({})).toBe(false);
    expect(isJustCreated({ created: "yes" })).toBe(false);
    expect(isJustCreated({ created: ["1", "1"] })).toBe(false);
  });
});

describe("parseTaskListQuery", () => {
  it("без параметров — все задачи списком по сроку", () => {
    expect(parseTaskListQuery({})).toEqual({
      view: "list",
      status: "all",
      sort: "due",
      assignee: null,
    });
  });

  it("принимает допустимые значения, включая «Просрочено»", () => {
    expect(parseTaskListQuery({ status: "overdue", sort: "rice" })).toEqual({
      view: "list",
      status: "overdue",
      sort: "rice",
      assignee: null,
    });
  });

  it("?view=board включает доску", () => {
    expect(parseTaskListQuery({ view: "board" }).view).toBe("board");
  });

  it("?view=backlog включает бэклог", () => {
    expect(parseTaskListQuery({ view: "backlog" }).view).toBe("backlog");
  });

  it("мусор заменяет значениями по умолчанию", () => {
    expect(parseTaskListQuery({ view: "kanban", status: "drop table", sort: "name" })).toEqual({
      view: "list",
      status: "all",
      sort: "due",
      assignee: null,
    });
  });

  it("повтор параметра (?status=a&status=b) не ломает страницу", () => {
    expect(parseTaskListQuery({ status: ["todo", "done"], view: ["board", "list"] })).toEqual({
      view: "list",
      status: "all",
      sort: "due",
      assignee: null,
    });
  });

  it("?assignee= принимает только uuid, остальное отбрасывает", () => {
    const id = "a0000000-0000-4000-8000-000000000001";
    expect(parseTaskListQuery({ assignee: id }).assignee).toBe(id);
    expect(parseTaskListQuery({ assignee: "'; drop table tasks; --" }).assignee).toBeNull();
    expect(parseTaskListQuery({ assignee: [id, id] }).assignee).toBeNull();
  });
});

describe("buildTaskListHref", () => {
  it("значения по умолчанию не пишет в адрес", () => {
    expect(buildTaskListHref({ view: "list", status: "all", sort: "due" })).toBe("/tasks");
  });

  it("пишет выбранный статус и сортировку", () => {
    expect(buildTaskListHref({ view: "list", status: "review", sort: "rice" })).toBe(
      "/tasks?status=review&sort=rice",
    );
  });

  it("исполнитель сохраняется в списке и на доске, в бэклоге его нет", () => {
    const id = "a0000000-0000-4000-8000-000000000001";
    expect(buildAssigneeTasksHref(id)).toBe(`/tasks?assignee=${id}`);
    expect(buildTaskListHref({ view: "list", status: "done", sort: "rice", assignee: id })).toBe(
      `/tasks?status=done&sort=rice&assignee=${id}`,
    );
    expect(buildTaskListHref({ view: "board", status: "all", sort: "due", assignee: id })).toBe(
      `/tasks?view=board&assignee=${id}`,
    );
    expect(buildTaskListHref({ view: "backlog", status: "all", sort: "due", assignee: id })).toBe(
      "/tasks?view=backlog",
    );
  });

  it("бэклог: только вид — ни статуса, ни порядка", () => {
    expect(buildTaskListHref({ view: "backlog", status: "review", sort: "rice" })).toBe(
      "/tasks?view=backlog",
    );
  });

  it("доска: пишет вид и порядок, а фильтр статуса не пишет", () => {
    expect(buildTaskListHref({ view: "board", status: "review", sort: "rice" })).toBe(
      "/tasks?view=board&sort=rice",
    );
    expect(buildTaskListHref({ view: "board", status: "all", sort: "due" })).toBe(
      "/tasks?view=board",
    );
  });
});
