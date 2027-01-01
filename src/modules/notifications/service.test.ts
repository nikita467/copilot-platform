import { beforeEach, describe, expect, it, vi } from "vitest";

import { recordAuditEvent } from "@/modules/audit/service";
import { markUnreadAsRead, notificationExists } from "@/modules/notifications/repository";
import { markAllNotificationsRead, markNotificationRead } from "@/modules/notifications/service";

// База подменена: проверяем правила сервиса. Настоящие запросы — в notifications.db.test.ts.

const fakeTx = { name: "транзакция" };

vi.mock("@/lib/db/client", () => ({
  withTransaction: vi.fn((work: (tx: unknown) => Promise<unknown>) => work(fakeTx)),
}));
vi.mock("@/modules/notifications/repository", () => ({
  countUnreadNotifications: vi.fn(),
  markUnreadAsRead: vi.fn(),
  notificationExists: vi.fn(),
  selectNotifications: vi.fn(),
}));
vi.mock("@/modules/audit/service", () => ({ recordAuditEvent: vi.fn() }));

const readEvent = (entityId: string) => ({
  actorType: "human",
  actorMemberId: "me",
  action: "updated",
  entityType: "notification",
  entityId,
  before: { isRead: false },
  after: { isRead: true },
});

beforeEach(() => vi.clearAllMocks());

describe("markNotificationRead", () => {
  it("пишет событие в той же транзакции", async () => {
    vi.mocked(markUnreadAsRead).mockResolvedValue(["n1"]);
    expect(await markNotificationRead("n1", "me")).toEqual({ success: true });
    expect(markUnreadAsRead).toHaveBeenCalledWith(fakeTx, "me", "n1");
    expect(recordAuditEvent).toHaveBeenCalledExactlyOnceWith(readEvent("n1"), fakeTx);
  });

  it("уже прочитанное — успех без события", async () => {
    vi.mocked(markUnreadAsRead).mockResolvedValue([]);
    vi.mocked(notificationExists).mockResolvedValue(true);
    expect(await markNotificationRead("n1", "me")).toEqual({ success: true });
    expect(recordAuditEvent).not.toHaveBeenCalled();
  });

  it("чужое или несуществующее — «не найдено»", async () => {
    vi.mocked(markUnreadAsRead).mockResolvedValue([]);
    vi.mocked(notificationExists).mockResolvedValue(false);
    expect(await markNotificationRead("n1", "me")).toEqual({ success: false, notFound: true });
    expect(recordAuditEvent).not.toHaveBeenCalled();
  });
});

describe("markAllNotificationsRead", () => {
  it("пишет по событию на каждое изменённое уведомление", async () => {
    vi.mocked(markUnreadAsRead).mockResolvedValue(["n1", "n2"]);
    expect(await markAllNotificationsRead("me")).toBe(2);
    expect(markUnreadAsRead).toHaveBeenCalledWith(fakeTx, "me");
    expect(vi.mocked(recordAuditEvent).mock.calls).toEqual([
      [readEvent("n1"), fakeTx],
      [readEvent("n2"), fakeTx],
    ]);
  });

  it("если непрочитанных нет, в журнал ничего не пишет", async () => {
    vi.mocked(markUnreadAsRead).mockResolvedValue([]);
    expect(await markAllNotificationsRead("me")).toBe(0);
    expect(recordAuditEvent).not.toHaveBeenCalled();
  });
});
