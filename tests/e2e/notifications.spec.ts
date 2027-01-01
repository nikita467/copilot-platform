import { expect, test } from "@playwright/test";

import messages from "@/messages/ru.json";
import { MEMBER_IDS } from "@/seed/demo-data";
import { DEMO_PROPOSALS } from "@/seed/demo-proposals";

import { loginAs } from "./support/login";
import { uniqueName } from "./support/unique-name";
import { addUnreadNotification } from "./support/unread-notification";

const t = messages.Notifications;

test("Мария отмечает прочитанным одно уведомление, потом все; список не закрывается", async ({
  page,
}) => {
  const first = uniqueName("Первое");
  const second = uniqueName("Второе");
  await addUnreadNotification(MEMBER_IDS.maria, first);
  await addUnreadNotification(MEMBER_IDS.maria, second);
  await loginAs(page, "maria", "/tasks");

  const bell = page.getByRole("button", { name: new RegExp(`^${t.bell}`) });
  await bell.click();
  const list = page.getByRole("dialog", { name: t.recent });
  const row = (title: string) => list.getByRole("listitem").filter({ hasText: title });
  await row(first).getByRole("button").press("Enter");
  await expect(list.getByRole("status")).toHaveText(t.markedRead);
  await expect(row(first).getByText(t.isNew)).toHaveCount(0);
  await expect(row(second).getByText(t.isNew)).toBeVisible();
  await expect(list.getByRole("region", { name: t.list })).toBeFocused();

  await list.getByRole("button", { name: t.markAllRead }).click();
  await expect(list.getByRole("status")).toHaveText(t.markedAllRead);
  await expect(list.getByRole("button")).toHaveCount(0);

  await page.reload();
  await expect(bell).toHaveAccessibleName(t.bellCount.replace("{count}", "0"));
});

test("старый адрес страницы ведёт на дашборд и открывает то же предложение", async ({ page }) => {
  await loginAs(page, "nikita", `/notifications?proposal=${DEMO_PROPOSALS[0].id}`);
  await expect(page).toHaveURL(`/dashboard?proposal=${DEMO_PROPOSALS[0].id}`);
  await expect(page.getByText(messages.Assistant.proposal.fromNotification)).toBeVisible();

  const nav = page.getByRole("navigation").getByRole("link", { name: t.bell });
  await expect(nav).toHaveCount(0);
});
