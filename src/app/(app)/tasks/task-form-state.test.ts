import { describe, expect, it } from "vitest";

import { readTaskForm } from "./task-form-state";

describe("readTaskForm", () => {
  it("берёт только поля формы и только строки", () => {
    const formData = new FormData();
    formData.set("title", "Задача");
    formData.set("status", "todo");
    formData.set("riceReach", "");
    formData.set("actorMemberId", "подмена автора");
    formData.set("estimateHours", new Blob(["12"]));

    expect(readTaskForm(formData)).toEqual({
      title: "Задача",
      status: "todo",
      riceReach: "",
    });
  });
});
