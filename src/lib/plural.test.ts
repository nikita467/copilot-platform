import { describe, expect, it } from "vitest";

import { countLabel } from "@/lib/plural";

const forms = { one: "{count} задача", few: "{count} задачи", many: "{count} задач" };

describe("countLabel", () => {
  it("выбирает форму слова по числу", () => {
    expect([0, 1, 2, 5, 11, 21].map((count) => countLabel(count, forms))).toEqual([
      "0 задач",
      "1 задача",
      "2 задачи",
      "5 задач",
      "11 задач",
      "21 задача",
    ]);
  });
});
