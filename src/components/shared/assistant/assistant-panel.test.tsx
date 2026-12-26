// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import messages from "@/messages/ru.json";
import type { AssistantReply } from "@/modules/assistant/types";

import { AskAssistantButton, AssistantIconButton } from "./assistant-button";
import { AssistantProvider } from "./assistant-provider";

// Настоящие server action и адрес страницы в тесте недоступны.
vi.mock("@/app/(app)/assistant/actions", () => ({ decideProposalAction: vi.fn() }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams() }));

const t = messages.Assistant;
const fetchMock = vi.fn<typeof fetch>();

const ANSWER: AssistantReply = {
  mode: "demo",
  summary: "Перегружен 1 человек.",
  sections: [
    { title: "Нагрузка", items: [{ title: "Артём — 127%", detail: "38 ч при норме 30 ч" }] },
  ],
  proposals: [
    {
      id: "p1",
      status: "pending",
      staleReason: null,
      title: "Переназначить «Тёмная тема»: Артём → Никита",
      reason: "Артём: 127% → 87%.",
      task: { id: "t5", title: "Тёмная тема" },
      decidedByName: null,
      decidedAtLabel: null,
      canDecide: true,
    },
  ],
};

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockImplementation(async () => Response.json(ANSWER));
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const question = (name: string) => screen.getByRole("button", { name });

async function open(buttonName: string = t.open) {
  const user = userEvent.setup();
  render(
    <AssistantProvider>
      <AssistantIconButton />
      <AskAssistantButton />
    </AssistantProvider>,
  );
  await user.click(screen.getByRole("button", { name: buttonName }));
  await screen.findByRole("dialog", { name: t.title });
  return user;
}

async function closeWithEsc(user: ReturnType<typeof userEvent.setup>) {
  await user.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
}

describe("панель ассистента", () => {
  it("открывается как диалог: фокус на первом вопросе, видна пометка «демо»", async () => {
    await open();
    await waitFor(() => expect(document.activeElement).toBe(question(t.scenarios.overdue)));
    expect(screen.getByText(t.demoMode)).toBeTruthy();
    expect(screen.getByText(t.emptyTitle)).toBeTruthy();
    const group = screen.getByRole("group", { name: t.questions });
    expect(within(group).getAllByRole("button")).toHaveLength(5);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([[t.open], [t.ask]])("Esc возвращает фокус на кнопку «%s»", async (name) => {
    const user = await open(name);
    await closeWithEsc(user);
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("button", { name })));
  });

  it("ответ появляется в области aria-live, фокус остаётся на вопросе", async () => {
    const user = await open();
    await user.click(question(t.scenarios.overload));

    const log = screen.getByRole("log", { name: t.log });
    expect(log.getAttribute("aria-live")).toBe("polite");
    expect(await within(log).findByText(ANSWER.summary)).toBeTruthy();
    expect(document.activeElement).toBe(question(t.scenarios.overload));
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({ scenario: "overload" });
  });

  it("предложение: пометка «Требует подтверждения», ссылка на задачу закрывает панель", async () => {
    const user = await open();
    await user.click(question(t.scenarios.overload));
    const title = await screen.findByText(ANSWER.proposals[0].title);
    const card = title.closest("li") as HTMLElement;
    expect(within(card).getByText(t.needsConfirmation)).toBeTruthy();

    const link = within(card).getByRole("link", { name: "Тёмная тема" });
    expect(link.getAttribute("href")).toBe("/tasks/t5");
    link.addEventListener("click", (event) => event.preventDefault());
    await user.click(link);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("история сохраняется после закрытия панели", async () => {
    const user = await open();
    await user.click(question(t.scenarios.overload));
    await screen.findByText(ANSWER.summary);
    await closeWithEsc(user);
    await user.click(screen.getByRole("button", { name: t.ask }));
    expect(await screen.findByText(ANSWER.summary)).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("пока ассистент отвечает, второй вопрос не уходит", async () => {
    let finish: (response: Response) => void = () => {};
    fetchMock.mockImplementation(() => new Promise((resolve) => (finish = resolve)));
    const user = await open();
    await user.click(question(t.scenarios.overdue));
    expect(question(t.scenarios.overload).getAttribute("aria-disabled")).toBe("true");
    await user.click(question(t.scenarios.overload));
    expect(fetchMock).toHaveBeenCalledOnce();

    finish(Response.json(ANSWER));
    await screen.findByText(ANSWER.summary);
    expect(question(t.scenarios.overload).getAttribute("aria-disabled")).toBe("false");
  });

  it("после ошибки «Повторить» задаёт тот же вопрос, прежние ответы на месте", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const user = await open();
    await user.click(question(t.scenarios.overload));
    await screen.findByText(ANSWER.summary);

    fetchMock.mockImplementationOnce(async () => Response.json({ error: "" }, { status: 500 }));
    await user.click(question(t.scenarios.overdue));
    const retry = await screen.findByRole("button", { name: messages.ErrorState.retry });
    expect(screen.getByText(ANSWER.summary)).toBeTruthy();

    await user.click(retry);
    await waitFor(() => expect(screen.getAllByText(ANSWER.summary)).toHaveLength(2));
    expect(screen.queryByRole("button", { name: messages.ErrorState.retry })).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("log"));
    expect(JSON.parse(String(fetchMock.mock.calls[2][1]?.body))).toEqual({ scenario: "overdue" });
  });
});
