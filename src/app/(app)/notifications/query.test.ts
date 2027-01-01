import { expect, it } from "vitest";

import { parseNotificationId } from "./query";

it("parseNotificationId пропускает только uuid", () => {
  const id = "d0000000-0000-4000-8000-000000000001";
  expect(parseNotificationId(id)).toBe(id);
  expect(parseNotificationId("1")).toBeNull();
  expect(parseNotificationId(undefined)).toBeNull();
});
