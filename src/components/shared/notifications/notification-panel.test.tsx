// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import messages from "@/messages/ru.json";
import type { NotificationFilter } from "@/modules/notifications/types";

import { NotificationPanel } from "./notification-panel";
import type { NotificationView } from "./notification-view";

const t = messages.Notifications;

const actions = vi.hoisted(() => ({
  markNotificationReadAction: vi.fn(),
  markAllNotificationsReadAction: vi.fn(),
}));
vi.mock("@/app/(app)/notifications/actions", () => actions);

function view(patch: Partial<NotificationView>): NotificationView {
  return {
    id: "n1",
    type: "task_overdue",
    title: "Задача просрочена",
    body: "Текст",
    taskId: "t1",
    proposalId: null,
    proposalStatus: null,
    isRead: false,
    createdAt: "2026-12-04T12:00:00.000Z",
    createdAtLabel: "4 дек., 15:00",
    ...patch,
  };
}

const ITEMS = [
  view({}),
  view({ id: "n2", type: "member_overload", title: "Перегружен", taskId: null }),
  view({ id: "n3", type: "assistant_suggestion", title: "Предложение", isRead: true }),
];

function panel(filter: NotificationFilter, items = ITEMS, hasUnread = true) {
  return (
    <NotificationPanel
      items={items}
      hasUnread={hasUnread}
      filter={filter}
      filterHrefs={{ unread: "/notifications", all: "/notifications?filter=all" }}
      empty={<p>Пусто</p>}
    />
  );
}

function renderPanel(items = ITEMS, hasUnread = true) {
  render(panel("unread", items, hasUnread));
  return userEvent.setup();
}

beforeEach(() => vi.resetAllMocks());
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("NotificationPanel", () => {
  it("у каждого типа есть иконка и текст, у непрочитанных — «Новое»", () => {
    renderPanel();
    const [overdue, overload, suggestion] = within(
      screen.getByRole("region", { name: t.list }),
    ).getAllByRole("listitem");
    for (const [row, label] of [
      [overdue, t.types.task_overdue],
      [overload, t.types.member_overload],
      [suggestion, t.types.assistant_suggestion],
    ] as const) {
      expect(within(row).getByText(label).querySelector("svg")).not.toBeNull();
    }
    expect(within(overdue).getByText(t.isNew)).toBeTruthy();
    expect(within(suggestion).queryByText(t.isNew)).toBeNull();
  });

  it("заголовок ведёт на задачу, а без задачи — просто текст", () => {
    renderPanel();
    const link = screen.getByRole("link", { name: "Задача просрочена" });
    expect(link.getAttribute("href")).toBe("/tasks/t1");
    expect(screen.queryByRole("link", { name: "Перегружен" })).toBeNull();
  });

  it("пометка о подтверждении — только у предложения ассистента", () => {
    renderPanel();
    expect(screen.getAllByText(t.confirmationNeeded)).toHaveLength(1);
  });

  it("«Прочитано» отправляет id, сообщает результат и переводит фокус на список", async () => {
    actions.markNotificationReadAction.mockResolvedValue({ message: t.markedRead, isError: false });
    const user = renderPanel();
    await user.click(
      screen.getByRole("button", { name: t.markReadFor.replace("{title}", "Задача просрочена") }),
    );

    expect(actions.markNotificationReadAction).toHaveBeenCalledExactlyOnceWith("n1");
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe(t.markedRead));
    expect(document.activeElement).toBe(screen.getByRole("region", { name: t.list }));
  });

  it("при ошибке показывает текст и оставляет фокус на кнопке", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    actions.markAllNotificationsReadAction.mockRejectedValue(new Error("нет сети"));
    const user = renderPanel();
    const button = screen.getByRole("button", { name: t.markAllRead });
    await user.click(button);

    await waitFor(() => expect(screen.getByRole("status").textContent).toBe(t.saveError));
    expect(document.activeElement).toBe(button);
  });

  it("смена фильтра сохраняет фокус на ссылке и убирает прошлое сообщение", async () => {
    actions.markAllNotificationsReadAction.mockResolvedValue({
      message: t.markedAllRead,
      isError: false,
    });
    const { rerender } = render(panel("unread"));
    await userEvent.setup().click(screen.getByRole("button", { name: t.markAllRead }));
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe(t.markedAllRead));

    const link = screen.getByRole("link", { name: t.filterAll });
    link.focus();
    rerender(panel("all"));

    expect(document.activeElement).toBe(link);
    expect(link.getAttribute("aria-current")).toBe("true");
    expect(screen.getByRole("status").textContent).toBe("");
  });

  it("нечего читать — нет «Прочитать все», вместо списка подсказка", () => {
    renderPanel([], false);
    expect(screen.queryByRole("button", { name: t.markAllRead })).toBeNull();
    expect(screen.getByText("Пусто")).toBeTruthy();
  });
});
