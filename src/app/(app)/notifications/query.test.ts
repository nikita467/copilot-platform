import { describe, expect, it } from "vitest";

import { buildNotificationsHref, parseNotificationFilter, parseNotificationId } from "./query";

describe("parseNotificationFilter", () => {
  it("без параметра — непрочитанные", () => {
    expect(parseNotificationFilter({})).toBe("unread");
  });

  it("понимает оба фильтра", () => {
    expect(parseNotificationFilter({ filter: "all" })).toBe("all");
    expect(parseNotificationFilter({ filter: "unread" })).toBe("unread");
  });

  it("неверное значение — непрочитанные", () => {
    for (const filter of ["read", "", ["all", "unread"]]) {
      expect(parseNotificationFilter({ filter })).toBe("unread");
    }
  });
});

describe("buildNotificationsHref", () => {
  it("фильтр по умолчанию в адрес не пишется", () => {
    expect(buildNotificationsHref("unread")).toBe("/notifications");
    expect(buildNotificationsHref("all")).toBe("/notifications?filter=all");
  });
});

describe("parseNotificationId", () => {
  it("пропускает только uuid", () => {
    const id = "d0000000-0000-4000-8000-000000000001";
    expect(parseNotificationId(id)).toBe(id);
    expect(parseNotificationId("1")).toBeNull();
    expect(parseNotificationId(undefined)).toBeNull();
  });
});
