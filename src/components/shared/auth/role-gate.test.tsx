// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { currentUserCan } from "@/lib/current-member";
import messages from "@/messages/ru.json";

import { RoleGate } from "./role-gate";
import { RoleNotice } from "./role-notice";

vi.mock("@/lib/current-member", () => ({ currentUserCan: vi.fn() }));

const can = vi.mocked(currentUserCan);
const renderGate = async () =>
  render(
    await RoleGate({
      permission: "tasks.edit",
      fallback: <RoleNotice />,
      children: <button type="button">Новая задача</button>,
    }),
  );

beforeEach(() => {
  can.mockReset();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("право есть — кнопка без объяснений", async () => {
  can.mockResolvedValue(true);
  await renderGate();
  expect(can).toHaveBeenCalledExactlyOnceWith("tasks.edit");
  expect(screen.getByRole("button")).toBeTruthy();
  expect(screen.queryByText(messages.Auth.readOnly)).toBeNull();
});

it("права нет — кнопки нет в разметке, на её месте объяснение", async () => {
  can.mockResolvedValue(false);
  await renderGate();
  expect(screen.queryByRole("button")).toBeNull();
  expect(screen.getByText(messages.Auth.readOnly)).toBeTruthy();
});

it("база не ответила — пусто, страница не падает", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  can.mockRejectedValue(new Error("ECONNREFUSED"));
  const { container } = await renderGate();
  expect(container.innerHTML).toBe("");
});
