// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { decideProposalAction } from "@/app/(app)/assistant/actions";
import messages from "@/messages/ru.json";
import type { ProposalView } from "@/modules/proposals/types";

import { AssistantIconButton } from "./assistant-button";
import { AssistantProvider } from "./assistant-provider";
import { describeProposalStatus } from "./proposal-card";

vi.mock("@/app/(app)/assistant/actions", () => ({ decideProposalAction: vi.fn() }));

const url = vi.hoisted(() => ({ search: "" }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(url.search) }));

const t = messages.Assistant;
const fetchMock = vi.fn<typeof fetch>();
const decide = vi.mocked(decideProposalAction);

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
const decided = (patch: Partial<ProposalView>): ProposalView => ({
  ...PENDING,
  decidedByName: "Никита",
  decidedAtLabel: "15 дек., 14:30",
  ...patch,
});
const CONFIRMED = decided({ status: "confirmed" });

beforeEach(() => {
  decide.mockReset();
  fetchMock.mockReset();
  fetchMock.mockImplementation(async () =>
    Response.json({ mode: "demo", summary: "Вывод", sections: [], proposals: [PENDING] }),
  );
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  cleanup();
  url.search = "";
  window.history.replaceState(null, "", "/");
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const renderPanel = () =>
  render(
    <AssistantProvider>
      <AssistantIconButton />
    </AssistantProvider>,
  );

const cards = () => screen.getAllByRole("group", { name: PENDING.title });
const confirmName = `Подтвердить: ${PENDING.title}`;
const rejectName = `Отклонить: ${PENDING.title}`;

/** Открывает панель и задаёт вопрос `times` раз. */
async function askOverload(times = 1) {
  const user = userEvent.setup();
  renderPanel();
  await user.click(screen.getByRole("button", { name: t.open }));
  for (let count = 1; count <= times; count++) {
    await user.click(await screen.findByRole("button", { name: t.scenarios.overload }));
    await waitFor(() => expect(cards()).toHaveLength(count));
  }
  return user;
}

describe("решение по предложению", () => {
  it.each([
    ["confirm", confirmName, CONFIRMED, "Подтверждено: Никита, 15 дек., 14:30"],
    ["reject", rejectName, decided({ status: "rejected" }), "Отклонено: Никита, 15 дек., 14:30"],
    [
      "confirm",
      confirmName,
      decided({ status: "stale", staleReason: "assignee_changed" }),
      "Устарело: исполнитель уже изменился",
    ],
  ] as const)("%s: результат на карточке, озвучен, фокус на карточке", async (...args) => {
    const [decision, buttonName, proposal, text] = args;
    decide.mockResolvedValue({ success: true, proposal });
    const user = await askOverload();
    await user.click(screen.getByRole("button", { name: buttonName }));

    expect(await within(cards()[0]).findByText(text)).toBeTruthy();
    expect(decide).toHaveBeenCalledExactlyOnceWith("p1", decision);
    expect(within(cards()[0]).queryAllByRole("button")).toEqual([]);
    expect(document.activeElement).toBe(cards()[0]);
    expect(screen.getByRole("status").textContent).toBe(`${PENDING.title}. ${text}`);
    // В истории то же изменение не озвучивается второй раз.
    expect(within(cards()[0]).getByText(text).closest("[aria-live='off']")).toBeTruthy();
  });

  it("обновляются все карточки этого предложения в истории", async () => {
    decide.mockResolvedValue({ success: true, proposal: CONFIRMED });
    const user = await askOverload(2);
    await user.click(screen.getAllByRole("button", { name: confirmName })[0]);
    await waitFor(() => expect(screen.getAllByText(/^Подтверждено:/)).toHaveLength(2));
    expect(screen.queryByRole("button", { name: confirmName })).toBeNull();
  });

  it("второе нажатие, пока решение сохраняется, ничего не отправляет", async () => {
    let finish: (result: { success: true; proposal: ProposalView }) => void = () => {};
    decide.mockImplementation(() => new Promise((resolve) => (finish = resolve)));
    const user = await askOverload();
    await user.click(screen.getByRole("button", { name: confirmName }));
    const reject = screen.getByRole("button", { name: rejectName });
    expect(reject.getAttribute("aria-disabled")).toBe("true");
    await user.click(reject);
    await user.click(screen.getByRole("button", { name: confirmName }));
    expect(decide).toHaveBeenCalledOnce();
    await act(async () => finish({ success: true, proposal: CONFIRMED }));
  });

  it.each([
    [
      "сервис вернул ошибку",
      () => decide.mockResolvedValueOnce({ success: false, message: t.proposal.saveError }),
    ],
    ["запрос не дошёл", () => decide.mockRejectedValueOnce(new Error("offline"))],
  ])("%s: текст ошибки, фокус на кнопке, можно повторить", async (_name, fail) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    fail();
    const user = await askOverload();
    const confirm = screen.getByRole("button", { name: confirmName });
    await user.click(confirm);
    expect((await screen.findByText(t.proposal.saveError)).getAttribute("role")).toBe("alert");
    expect(document.activeElement).toBe(confirm);

    decide.mockResolvedValue({ success: true, proposal: CONFIRMED });
    await user.click(confirm);
    expect(await screen.findByText(/^Подтверждено:/)).toBeTruthy();
    expect(screen.queryByText(t.proposal.saveError)).toBeNull();
  });
});

describe("ссылка из уведомления", () => {
  function openLink() {
    url.search = "proposal=p1";
    window.history.replaceState(null, "", "/tasks/t5?proposal=p1");
    renderPanel();
  }

  it("открывает панель с карточкой; после закрытия адрес чистый, фокус на кнопке в шапке", async () => {
    fetchMock.mockImplementation(async () => Response.json(PENDING));
    openLink();
    expect(await screen.findByRole("button", { name: confirmName })).toBeTruthy();
    expect(screen.getByText(t.proposal.fromNotification)).toBeTruthy();
    expect(fetchMock.mock.calls).toEqual([["/api/assistant/proposals/p1"]]);

    await userEvent.setup().keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(window.location.pathname + window.location.search).toBe("/tasks/t5");
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole("button", { name: t.open })),
    );
  });

  it("уже решённое предложение — без кнопок", async () => {
    fetchMock.mockImplementation(async () => Response.json(CONFIRMED));
    openLink();
    expect(await screen.findByText(/^Подтверждено:/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: confirmName })).toBeNull();
  });

  it("роль не может решать — карточка с объяснением вместо кнопок", async () => {
    fetchMock.mockImplementation(async () => Response.json({ ...PENDING, canDecide: false }));
    openLink();
    expect(await screen.findByText(t.proposal.readOnly)).toBeTruthy();
    expect(within(cards()[0]).getByText(t.needsConfirmation)).toBeTruthy();
    expect(within(cards()[0]).getByText(PENDING.reason)).toBeTruthy();
    expect(within(cards()[0]).queryAllByRole("button")).toEqual([]);
  });

  it("решённое предложение объяснения не показывает", async () => {
    fetchMock.mockImplementation(async () => Response.json({ ...CONFIRMED, canDecide: false }));
    openLink();
    expect(await screen.findByText(/^Подтверждено:/)).toBeTruthy();
    expect(screen.queryByText(t.proposal.readOnly)).toBeNull();
  });

  it("предложения нет — понятный текст; сбой — «Повторить»", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    fetchMock.mockImplementationOnce(async () => Response.json({}, { status: 500 }));
    fetchMock.mockImplementationOnce(async () => Response.json({}, { status: 404 }));
    openLink();
    const retry = await screen.findByRole("button", { name: messages.ErrorState.retry });
    await userEvent.setup().click(retry);
    expect(await screen.findByText(t.proposal.notFound)).toBeTruthy();
  });
});

it("у каждой причины «устарело» есть текст", () => {
  for (const staleReason of Object.keys(t.proposal.staleReasons)) {
    const proposal = decided({
      status: "stale",
      staleReason: staleReason as ProposalView["staleReason"],
    });
    expect(describeProposalStatus(proposal)).toMatch(/^Устарело: .+/);
  }
});
