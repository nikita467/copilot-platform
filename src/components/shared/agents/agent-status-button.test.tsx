// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { setAgentStatusAction } from "@/app/(app)/agents/actions";
import type { AgentStatusState } from "@/app/(app)/agents/agent-status-state";
import messages from "@/messages/ru.json";

import { AgentStatusButton } from "./agent-status-button";

vi.mock("@/app/(app)/agents/actions", () => ({ setAgentStatusAction: vi.fn() }));

const t = messages.Agents;
const action = vi.mocked(setAgentStatusAction);
const NAME = "Планировщик нагрузки";

const button = (label: string) => screen.getByRole("button", { name: `${label}: ${NAME}` });
const view = (status: "active" | "paused") => (
  <AgentStatusButton agentId="a1" agentName={NAME} status={status} />
);

beforeEach(() => {
  action.mockReset();
});
afterEach(cleanup);

describe("кнопка паузы", () => {
  it("ставит на паузу: результат озвучен, после обновления кнопка «Включить», фокус на ней", async () => {
    action.mockResolvedValue({ message: t.statusSaved.paused, isError: false });
    const { rerender } = render(view("active"));
    await userEvent.setup().click(button(t.pause));

    await waitFor(() => expect(screen.getByRole("status").textContent).toBe(t.statusSaved.paused));
    expect(action.mock.calls[0][0]).toBe("a1");
    expect(action.mock.calls[0][2].get("status")).toBe("paused");

    rerender(view("paused"));
    expect(document.activeElement).toBe(button(t.resume));
  });

  it("на паузе отправляет «включить»", async () => {
    action.mockResolvedValue({ message: t.statusSaved.active, isError: false });
    render(view("paused"));
    await userEvent.setup().click(button(t.resume));
    await waitFor(() => expect(action).toHaveBeenCalledOnce());
    expect(action.mock.calls[0][2].get("status")).toBe("active");
  });

  it("второе нажатие, пока сохраняется, ничего не отправляет", async () => {
    let finish: (state: AgentStatusState) => void = () => {};
    action.mockImplementation(() => new Promise((resolve) => (finish = resolve)));
    const user = userEvent.setup();
    render(view("active"));
    await user.click(button(t.pause));
    expect(button(t.pause).getAttribute("aria-disabled")).toBe("true");
    expect(screen.getByRole("status").textContent).toBe(t.saving);
    await user.click(button(t.pause));
    await act(async () => finish({ message: null, isError: false }));
    expect(action).toHaveBeenCalledOnce();
  });

  it("после ошибки фокус на кнопке и можно повторить", async () => {
    action.mockResolvedValueOnce({ message: t.saveError, isError: true });
    action.mockResolvedValueOnce({ message: t.statusSaved.paused, isError: false });
    const user = userEvent.setup();
    render(view("active"));
    await user.click(button(t.pause));
    expect(await screen.findByText(t.saveError)).toBeTruthy();
    expect(document.activeElement).toBe(button(t.pause));
    await user.click(button(t.pause));
    expect(await screen.findByText(t.statusSaved.paused)).toBeTruthy();
  });
});
