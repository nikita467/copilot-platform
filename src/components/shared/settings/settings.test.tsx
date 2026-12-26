// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { renameSelfAction, saveThemeAction } from "@/app/(app)/settings/actions";
import { ThemeSync } from "@/components/shared/theme/theme-sync";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { THEME_STORAGE_KEY } from "@/lib/theme";
import messages from "@/messages/ru.json";

import { NameForm } from "./name-form";
import { ThemePicker } from "./theme-picker";

vi.mock("@/app/(app)/settings/actions", () => ({
  renameSelfAction: vi.fn(),
  saveThemeAction: vi.fn(),
}));

const t = messages.Settings;
const save = vi.mocked(saveThemeAction);
const isDark = () => document.documentElement.classList.contains("dark");
const radio = (name: string) => screen.getByRole<HTMLInputElement>("radio", { name });
const toggle = () => screen.getByRole("button", { name: messages.ThemeToggle.label });

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
  document.documentElement.className = "dark";
});
afterEach(cleanup);

describe("имя", () => {
  const field = () => screen.getByRole<HTMLInputElement>("textbox", { name: t.profile.name });

  it("отправляет новое имя и озвучивает результат", async () => {
    vi.mocked(renameSelfAction).mockResolvedValue({
      error: null,
      message: t.profile.saved,
      isError: false,
    });
    const user = userEvent.setup();
    render(<NameForm name="Алина" />);
    await user.clear(field());
    await user.type(field(), "Саша{Enter}");
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe(t.profile.saved));
    expect(vi.mocked(renameSelfAction).mock.calls[0][1].get("name")).toBe("Саша");
  });

  it("ошибка: фокус в поле, текст связан с ним, введённое не пропало", async () => {
    vi.mocked(renameSelfAction).mockResolvedValue({
      error: t.profile.errors.taken,
      message: null,
      isError: true,
    });
    const user = userEvent.setup();
    render(<NameForm name="Алина" />);
    await user.clear(field());
    await user.type(field(), "Артём");
    await user.click(screen.getByRole("button", { name: t.profile.submit }));
    const error = await screen.findByText(t.profile.errors.taken);
    expect(field().getAttribute("aria-describedby")).toContain(error.id);
    expect(document.activeElement).toBe(field());
    expect(field().value).toBe("Артём");
  });
});

describe("тема", () => {
  it("меняется сразу, сохраняется; кнопка в шапке и настройки показывают одно", async () => {
    save.mockResolvedValue(true);
    const user = userEvent.setup();
    render(
      <>
        <ThemeToggle />
        <ThemePicker />
      </>,
    );
    expect(radio(t.theme.options.dark).checked).toBe(true);

    await user.click(radio(t.theme.options.light));
    expect(isDark()).toBe(false);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
    expect(save).toHaveBeenLastCalledWith("light");
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe(t.theme.saved));

    await user.click(toggle());
    expect(save).toHaveBeenLastCalledWith("dark");
    await waitFor(() => expect(radio(t.theme.options.dark).checked).toBe(true));
  });

  it("не сохранилась — об этом говорят и настройки, и кнопка в шапке", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    save.mockResolvedValueOnce(false).mockRejectedValueOnce(new TypeError("Failed to fetch"));
    const user = userEvent.setup();
    render(
      <>
        <ThemeToggle />
        <ThemePicker />
      </>,
    );
    await user.click(radio(t.theme.options.light));
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe(t.theme.saveError));
    await user.click(toggle());
    expect((await screen.findByRole("alert")).textContent).toBe(messages.ThemeToggle.saveError);
  });

  it("быстрые нажатия: ответ на прошлый выбор не перебивает последний", async () => {
    const answers: ((saved: boolean) => void)[] = [];
    save.mockImplementation(() => new Promise((resolve) => answers.push(resolve)));
    const user = userEvent.setup();
    render(<ThemePicker />);
    await user.click(radio(t.theme.options.light));
    await user.click(radio(t.theme.options.dark));
    await act(async () => answers[0](false));
    expect(screen.getByRole("status").textContent).toBe(t.theme.saving);
    await act(async () => answers[1](true));
    expect(screen.getByRole("status").textContent).toBe(t.theme.saved);
    expect(isDark()).toBe(true);
  });

  it("тема с сервера применяется, но устаревшая не отменяет новый выбор", async () => {
    save.mockResolvedValue(true);
    const user = userEvent.setup();
    const { unmount } = render(<ThemeSync theme={null} />);
    expect(isDark()).toBe(true);
    unmount();

    const first = render(<ThemeSync theme="light" />);
    expect(isDark()).toBe(false);
    first.unmount();

    render(<ThemeToggle />);
    await user.click(toggle());
    expect(isDark()).toBe(true);
    // Каркас показали снова с прежним значением: выбор человека остаётся.
    render(<ThemeSync theme="light" />);
    expect(isDark()).toBe(true);
  });
});
