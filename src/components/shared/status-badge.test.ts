import { describe, expect, it } from "vitest";

import { STATUS_APPEARANCE } from "@/components/shared/status-badge";
import { DISPLAY_STATUSES } from "@/modules/tasks/task-status";

describe("StatusBadge", () => {
  it("задаёт иконку и цвета для каждого статуса", () => {
    for (const status of DISPLAY_STATUSES) {
      expect(STATUS_APPEARANCE[status].icon).toBeDefined();
      expect(STATUS_APPEARANCE[status].className).not.toBe("");
    }
  });

  it("берёт цвета только из токенов, без #hex", () => {
    for (const { className } of Object.values(STATUS_APPEARANCE)) {
      expect(className).not.toMatch(/#[0-9a-f]{3,8}/i);
    }
  });
});
