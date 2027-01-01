// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import messages from "@/messages/ru.json";

import { NotificationBellPopover } from "./notification-bell-popover";
import { formatBadgeCount, type NotificationView } from "./notification-view";

const t = messages.Notifications;
const refresh = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

const ITEM: NotificationView = {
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
};

vi.mock("@/app/(app)/notifications/actions", () => ({}));

beforeEach(() => refresh.mockClear());
afterEach(cleanup);

const getBell = () => screen.getByRole("button", { name: /^Уведомления/ });

describe("formatBadgeCount", () => {
  it("больше 99 — «99+»", () => {
    expect([1, 99, 100].map(formatBadgeCount)).toEqual(["1", "99", "99+"]);
  });
});

describe("NotificationBellPopover", () => {
  it("число есть в aria-label и на значке, изменение попадает в aria-live", () => {
    const { container, rerender } = render(
      <NotificationBellPopover summary={{ items: [ITEM], unread: 3 }} />,
    );
    const live = container.querySelector("[aria-live=polite]");
    expect(getBell().getAttribute("aria-label")).toBe("Уведомления, непрочитанных: 3");
    expect(getBell().textContent).toBe("3");
    expect(live?.textContent).toBe("Непрочитанных уведомлений: 3");

    rerender(<NotificationBellPopover summary={{ items: [ITEM], unread: 0 }} />);
    expect(getBell().getAttribute("aria-label")).toBe("Уведомления, непрочитанных: 0");
    expect(getBell().textContent).toBe("");
    // Тот же самый элемент: иначе скринридер не заметит изменения.
    expect(container.querySelector("[aria-live=polite]")).toBe(live);
    expect(live?.textContent).toBe("Непрочитанных уведомлений: 0");
  });

  it("открывает список со ссылками, Esc закрывает и возвращает фокус", async () => {
    const user = userEvent.setup();
    render(<NotificationBellPopover summary={{ items: [ITEM], unread: 1 }} />);
    await user.click(getBell());

    const dialog = await screen.findByRole("dialog", { name: t.recent });
    const link = within(dialog).getByRole("link", { name: ITEM.title });
    expect(link.getAttribute("href")).toBe("/tasks/t1");
    expect(within(dialog).getAllByRole("link")).toHaveLength(1);

    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(getBell()));
  });

  it("уведомлений нет — подсказка без списка и кнопок", async () => {
    render(<NotificationBellPopover summary={{ items: [], unread: 0 }} />);
    await userEvent.setup().click(getBell());
    const dialog = await screen.findByRole("dialog", { name: t.recent });
    expect(within(dialog).getByText(t.emptyTitle)).toBeTruthy();
    expect(within(dialog).queryByRole("button", { name: t.markAllRead })).toBeNull();
  });

  it("данные не загрузились — ошибка и «Повторить»", async () => {
    const user = userEvent.setup();
    render(<NotificationBellPopover summary={null} />);
    expect(getBell().getAttribute("aria-label")).toBe(t.bellError);
    await user.click(getBell());
    await user.click(await screen.findByRole("button", { name: messages.ErrorState.retry }));
    expect(refresh).toHaveBeenCalledOnce();
  });
});
