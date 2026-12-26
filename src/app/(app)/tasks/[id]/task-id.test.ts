import { describe, expect, it } from "vitest";

import { parseTaskId } from "./task-id";

describe("parseTaskId", () => {
  it("принимает uuid", () => {
    const id = "b0000000-0000-4000-8000-000000000004";
    expect(parseTaskId(id)).toBe(id);
  });

  it.each(["abc", "", "1", "b0000000-0000-4000-8000-00000000000z", "' or 1=1 --"])(
    "«%s» — не id задачи",
    (raw) => {
      expect(parseTaskId(raw)).toBeNull();
    },
  );
});
