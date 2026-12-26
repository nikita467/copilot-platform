// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";

import { decideProposalAction } from "@/app/(app)/assistant/actions";
import messages from "@/messages/ru.json";
import type { ProposalView } from "@/modules/proposals/types";

import { TeamProposals } from "./team-proposals";

vi.mock("@/app/(app)/assistant/actions", () => ({ decideProposalAction: vi.fn() }));
afterEach(cleanup);

const PENDING: ProposalView = {
  id: "p1",
  status: "pending",
  staleReason: null,
  title: "Переназначить «Тёмная тема»: Артём → Никита",
  reason: "Артём: 127% → 87%.",
  task: { id: "t5", title: "Тёмная тема" },
  decidedByName: null,
  decidedAtLabel: null,
  canDecide: true,
};
const REJECTED: ProposalView = {
  ...PENDING,
  status: "rejected",
  decidedByName: "Никита",
  decidedAtLabel: "17 дек., 14:30",
};

it("без предложений — подсказка", () => {
  render(<TeamProposals proposals={[]} />);
  expect(screen.getByText(messages.Team.noProposals)).toBeTruthy();
});

it.each([
  ["список обновился после ответа", false],
  ["список обновился раньше ответа", true],
])("результат решения виден и озвучен, фокус не потерян: %s", async (_name, listFirst) => {
  const view = render(<TeamProposals proposals={[PENDING]} />);
  vi.mocked(decideProposalAction).mockImplementation(async () => {
    if (listFirst) view.rerender(<TeamProposals proposals={[]} />);
    return { success: true, proposal: REJECTED };
  });
  await userEvent.setup().click(screen.getByRole("button", { name: /^Отклонить/ }));

  const result = "Отклонено: Никита, 17 дек., 14:30";
  expect(await screen.findByText(result)).toBeTruthy();
  expect(screen.getByRole("status").textContent).toBe(`${PENDING.title}. ${result}`);
  view.rerender(<TeamProposals proposals={[]} />);
  expect(screen.getByText(result)).toBeTruthy();
  expect(screen.queryByRole("button")).toBeNull();
  expect(document.activeElement).not.toBe(document.body);
});
