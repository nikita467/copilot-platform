// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { signIn, signOut } from "next-auth/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import messages from "@/messages/ru.json";

import { LoginForm } from "./login-form";
import { UserMenu } from "./user-menu";

const replace = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));
vi.mock("next-auth/react", () => ({ signIn: vi.fn(), signOut: vi.fn() }));

const t = messages.Auth;
const login = vi.mocked(signIn);
const answer = (error: string | null) => ({ error, ok: !error, status: 200, url: null });

beforeEach(() => vi.resetAllMocks());
afterEach(cleanup);

describe("LoginForm", () => {
  const emailField = () => screen.getByLabelText(new RegExp(t.email));
  const passwordField = () => screen.getByLabelText(new RegExp(t.password));

  async function submit(email: string, password: string) {
    const user = userEvent.setup();
    render(<LoginForm redirectTo="/tasks?view=board" />);
    if (email) await user.type(emailField(), email);
    if (password) await user.type(passwordField(), password);
    await user.click(screen.getByRole("button", { name: t.submit }));
  }

  it("верный пароль: открывает страницу, куда человек шёл", async () => {
    login.mockResolvedValue(answer(null));
    await submit("anna@x.example", "пароль");
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/tasks?view=board"));
    expect(login).toHaveBeenCalledExactlyOnceWith("credentials", {
      email: "anna@x.example",
      password: "пароль",
      redirect: false,
    });
  });

  it("пустые поля: ошибки у полей, фокус на почте, запроса нет", async () => {
    await submit("", "");
    expect(emailField().getAttribute("aria-invalid")).toBe("true");
    expect(passwordField().getAttribute("aria-invalid")).toBe("true");
    expect(document.activeElement).toBe(emailField());
    expect(login).not.toHaveBeenCalled();
  });

  it.each([
    ["CredentialsSignin", t.errors.invalid],
    ["LoginUnavailable", t.errors.unavailable],
    ["LoginBlocked", "Слишком много попыток входа. Попробуйте снова через 15 минут"],
  ])("%s: объясняет словами и даёт попробовать снова", async (code, text) => {
    login.mockResolvedValue(answer(code));
    await submit("anna@x.example", "не тот");
    expect((await screen.findByRole("alert")).textContent).toBe(text);
    expect(screen.getByRole("button", { name: t.submit })).toHaveProperty("disabled", false);
    expect(document.activeElement).toBe(passwordField());
    expect(replace).not.toHaveBeenCalled();
  });

  it("сеть пропала — понятная ошибка", async () => {
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    login.mockRejectedValue(new TypeError("Failed to fetch"));
    await submit("anna@x.example", "пароль");
    expect((await screen.findByRole("alert")).textContent).toBe(t.errors.unavailable);
  });
});

describe("UserMenu", () => {
  it("показывает, кто вошёл и с какой ролью; сбой выхода виден в меню", async () => {
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    vi.mocked(signOut).mockRejectedValue(new TypeError("Failed to fetch"));
    const user = userEvent.setup();
    render(<UserMenu user={{ name: "Алина", email: "alina@x.example", role: "member" }} />);

    await user.click(screen.getByRole("button", { name: /Алина/ }));
    expect(await screen.findByText("alina@x.example")).toBeTruthy();
    expect(screen.getByText(t.roles.member)).toBeTruthy();

    await user.click(screen.getByRole("menuitem", { name: t.logout }));
    expect(signOut).toHaveBeenCalledWith({ redirect: false });
    expect((await screen.findByRole("alert")).textContent).toBe(t.logoutError);
  });

  it("имя не загрузилось — выйти всё равно можно", async () => {
    const user = userEvent.setup();
    render(<UserMenu user={null} />);
    await user.click(screen.getByRole("button", { name: t.userMenuUnknown }));
    expect(await screen.findByRole("menuitem", { name: t.logout })).toBeTruthy();
  });
});
