import { expect, type Page, test } from "@playwright/test";

import { fillTemplate } from "@/lib/fill-template";
import messages from "@/messages/ru.json";
import { NAME_MAX_LENGTH } from "@/modules/users/profile-schema";

import { demoUser } from "./support/demo";
import { loginAs } from "./support/login";

const t = messages.Settings;

// Тесты этого файла идут по очереди: они меняют самих демо-людей, а не свои новые записи.
// Каждый возвращает всё как было. Имя меняем Денису: точное «Мария» ищет тест комнаты.
test.describe.configure({ mode: "default" });

const isDark = (page: Page) => expect(page.locator("html")).toHaveClass(/\bdark\b/);
const isLight = (page: Page) => expect(page.locator("html")).not.toHaveClass(/\bdark\b/);
const theme = (page: Page, name: string) => page.getByRole("radio", { name });

test("тема: выбирается с клавиатуры и действует на другом устройстве", async ({
  page,
  browser,
}) => {
  await loginAs(page, "maria", "/settings");
  await isDark(page);
  await theme(page, t.theme.options.dark).focus();
  await page.keyboard.press("ArrowDown");
  await isLight(page);
  await expect(page.getByText(t.theme.saved)).toBeVisible();

  // Новый браузер: в его памяти темы нет, подсказать её может только база.
  const other = await browser.newContext();
  const otherPage = await other.newPage();
  await loginAs(otherPage, "maria", "/dashboard");
  await isLight(otherPage);
  await other.close();

  // Кнопка в шапке меняет то же самое.
  const saved = page.waitForResponse((response) => response.request().method() === "POST");
  await page.getByRole("button", { name: messages.ThemeToggle.label }).click();
  await expect(theme(page, t.theme.options.dark)).toBeChecked();
  await saved;
  await page.reload();
  await isDark(page);
});

test("имя: наблюдатель меняет своё, занятое — понятная ошибка", async ({ page }) => {
  const { name } = demoUser("denis");
  const newName = `${name} Лебедь`;
  const menu = (value: string) =>
    page.getByRole("button", {
      name: fillTemplate(messages.Auth.userMenu, { name: value }),
      exact: true,
    });
  const field = page.getByRole("textbox", { name: t.profile.name });
  const submit = page.getByRole("button", { name: t.profile.submit });

  await loginAs(page, "denis", "/dashboard");
  // Настройки открываются из меню пользователя.
  await menu(name).click();
  await page.getByRole("menuitem", { name: messages.Auth.settings }).click();
  await expect(page).toHaveURL("/settings");

  await field.fill(demoUser("artem").name.toUpperCase());
  await submit.click();
  await expect(page.getByText(t.profile.errors.taken)).toBeVisible();
  await expect(field).toBeFocused();
  await field.fill("я".repeat(NAME_MAX_LENGTH + 1));
  await submit.click();
  await expect(
    page.getByText(fillTemplate(t.profile.errors.tooLong, { max: NAME_MAX_LENGTH })),
  ).toBeVisible();

  await field.fill(newName);
  await submit.click();
  await expect(page.getByText(t.profile.saved)).toBeVisible();
  await expect(menu(newName)).toBeVisible();
  await page.reload();
  await expect(field).toHaveValue(newName);

  await field.fill(name);
  await submit.click();
  await expect(menu(name)).toBeVisible();
});

test("роль: владелец меняет её, и она действует без повторного входа", async ({
  page,
  browser,
}) => {
  const { name } = demoUser("artem");
  const row = page.getByRole("listitem", { name });
  const setRole = async (role: "member" | "viewer") => {
    await row.getByLabel(t.team.appRole).selectOption(role);
    await row.getByRole("button", { name: t.team.submit }).click();
    await expect(row.getByText(t.team.saved)).toBeVisible();
  };

  const artem = await browser.newContext();
  const artemPage = await artem.newPage();
  await loginAs(artemPage, "artem", "/settings/team");
  await expect(artemPage.getByText(t.team.readOnly)).toBeVisible();
  const newTask = artemPage.getByRole("button", { name: messages.TaskForm.openButton });
  await expect(newTask).toBeVisible();

  await loginAs(page, "nikita", "/settings/team");
  await setRole("viewer");
  await artemPage.goto("/tasks?view=backlog");
  await expect(artemPage.getByRole("main").getByText("Тёмная тема").first()).toBeVisible();
  await expect(newTask).toHaveCount(0);

  // Перезагрузка: текст «Сохранено» от первого раза не должен подменить второй.
  await page.reload();
  await setRole("member");
  await artemPage.reload();
  await expect(newTask).toBeVisible();
  await artem.close();
});
