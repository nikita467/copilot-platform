import { describe, expect, it } from "vitest";

import { getNotificationHref } from "./notification-view";

describe("getNotificationHref", () => {
  it.each([
    ["t1", "p1", "/tasks/t1?proposal=p1"],
    [null, "p1", "/notifications?proposal=p1"],
    ["t1", null, "/tasks/t1"],
    [null, null, null],
  ])("задача %s, предложение %s → %s", (taskId, proposalId, expected) => {
    expect(getNotificationHref({ taskId, proposalId })).toBe(expected);
  });
});
