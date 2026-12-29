// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { runMetricsCheckAction } from "@/app/(app)/agents/actions";
import type { AgentStatusState } from "@/app/(app)/agents/agent-status-state";
import messages from "@/messages/ru.json";

import { MetricsCheckButton } from "./metrics-check-button";

vi.mock("@/app/(app)/agents/actions", () => ({ runMetricsCheckAction: vi.fn() }));

const t = messages.Agents.metricsCheck;
const action = vi.mocked(runMetricsCheckAction);
const button = () => screen.getByRole("button", { name: t.button });

beforeEach(() => {
  action.mockReset();
});
afterEach(cleanup);

it("результат озвучен, фокус на кнопке; пока проверяем, второе нажатие не уходит", async () => {
  let finish: (state: AgentStatusState) => void = () => {};
  action.mockImplementation(() => new Promise((resolve) => (finish = resolve)));
  const user = userEvent.setup();
  render(<MetricsCheckButton />);
  await user.click(button());
  expect(button().getAttribute("aria-disabled")).toBe("true");
  expect(screen.getByRole("status").textContent).toBe(t.checking);
  await user.click(button());

  await act(async () => finish({ message: t.noAnomaly, isError: false }));
  expect(screen.getByRole("status").textContent).toBe(t.noAnomaly);
  expect(document.activeElement).toBe(button());
  expect(action).toHaveBeenCalledOnce();
});

it("после ошибки можно повторить", async () => {
  action.mockResolvedValueOnce({ message: t.error, isError: true });
  action.mockResolvedValueOnce({ message: t.paused, isError: false });
  const user = userEvent.setup();
  render(<MetricsCheckButton />);
  await user.click(button());
  expect(await screen.findByText(t.error)).toBeTruthy();
  await user.click(button());
  expect(await screen.findByText(t.paused)).toBeTruthy();
});
