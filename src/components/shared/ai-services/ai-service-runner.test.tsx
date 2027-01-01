// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { runAiServiceAction } from "@/app/(app)/ai-services/actions";
import { decideProposalAction } from "@/app/(app)/assistant/actions";
import type { RunAiServiceState } from "@/app/(app)/ai-services/run-state";
import messages from "@/messages/ru.json";
import type { AiServiceResult } from "@/modules/ai-services/types";
import type { AnomalyCaseView } from "@/modules/knowledge/anomaly-case";
import type { ProposalView } from "@/modules/proposals/types";

import { createAnomalyCaseAction } from "@/app/(app)/knowledge/actions";

import { AiServiceRunner } from "./ai-service-runner";

vi.mock("@/app/(app)/ai-services/actions", () => ({ runAiServiceAction: vi.fn() }));
vi.mock("@/app/(app)/assistant/actions", () => ({ decideProposalAction: vi.fn() }));
vi.mock("@/app/(app)/knowledge/actions", () => ({ createAnomalyCaseAction: vi.fn() }));
const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/app/(app)/tasks/actions", () => ({
  createTaskAction: vi.fn(),
  loadAssigneeOptionsAction: async () => [{ id: "a", fullName: "Алина" }],
}));

const t = messages.AiServices;
const action = vi.mocked(runAiServiceAction);
const RESULT: AiServiceResult = {
  mode: "demo",
  summary: "Короткий вывод",
  sections: [{ title: "Решили", items: ["<b>Первое</b>"] }],
  suggestedTask: { title: "Оценить автозаполнение" },
};

const done = (
  result: AiServiceResult = RESULT,
  proposals: ProposalView[] = [],
  cases: AnomalyCaseView[] = [],
): RunAiServiceState => ({ status: "done", result, proposals, proposalsNote: null, cases });

const renderRunner = (disabledReason: string | null = null) =>
  render(<AiServiceRunner serviceId="s1" name="Резюме" disabledReason={disabledReason} />);
const button = () => screen.getByRole("button", { name: "Запустить: Резюме" });
const live = () => document.querySelector<HTMLElement>("[aria-live=polite]")!;

beforeEach(() => {
  action.mockReset();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("результат появляется в готовой области aria-live, второе нажатие не уходит", async () => {
  let finish: (state: RunAiServiceState) => void = () => {};
  action.mockImplementation(() => new Promise((resolve) => (finish = resolve)));
  const user = userEvent.setup();
  renderRunner();
  const region = live();
  expect(region.textContent).toBe("");

  await user.click(button());
  expect(button().getAttribute("aria-disabled")).toBe("true");
  expect(screen.getByText(messages.Skeleton.loading)).toBeTruthy();
  await user.click(button());
  expect(action).toHaveBeenCalledOnce();

  await act(async () => finish(done()));
  expect(live()).toBe(region);
  expect(within(region).getByText("Короткий вывод")).toBeTruthy();
  expect(within(region).getByText(t.modes.demo)).toBeTruthy();
  expect(within(region).getByText(t.demoNote)).toBeTruthy();
  // Разметка из ответа остаётся текстом.
  expect(within(region).getByText("<b>Первое</b>")).toBeTruthy();
  expect(document.activeElement).toBe(button());
});

it("роль не подходит — объяснение рядом с кнопкой, без «Повторить»", async () => {
  action.mockResolvedValue({ status: "forbidden" });
  renderRunner();
  await userEvent.setup().click(button());
  expect((await screen.findByText(messages.Auth.forbidden)).getAttribute("role")).toBe("status");
  expect(screen.queryByText(t.runErrorTitle)).toBeNull();
});

it("настоящий ответ показывает тот же экран, но без метки «Демо»", async () => {
  action.mockResolvedValue(done({ ...RESULT, mode: "live" }));
  renderRunner();
  await userEvent.setup().click(button());
  expect(await screen.findByText("Короткий вывод")).toBeTruthy();
  expect(screen.queryByText(t.modes.demo)).toBeNull();
  expect(screen.queryByText(t.demoNote)).toBeNull();
});

it("выключенный не запускается, причина связана с кнопкой", async () => {
  renderRunner("Нет источника.");
  expect(button().getAttribute("aria-disabled")).toBe("true");
  const reason = document.getElementById(button().getAttribute("aria-describedby")!);
  expect(reason?.textContent).toBe("Сервис выключен. Нет источника.");
  await userEvent.setup().click(button());
  expect(action).not.toHaveBeenCalled();
});

it("сервис выключили, пока страница открыта, — причина из ответа сервера", async () => {
  action.mockResolvedValue({ status: "disabled", reason: "На проверке." });
  renderRunner();
  await userEvent.setup().click(button());
  expect(await screen.findByText("Сервис выключен. На проверке.")).toBeTruthy();
  expect(live().textContent).toBe("");
});

it("после сбоя «Повторить» запускает снова и возвращает фокус на кнопку", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  action.mockRejectedValueOnce(new Error("нет сети"));
  action.mockResolvedValueOnce(done());
  const user = userEvent.setup();
  renderRunner();
  await user.click(button());
  expect(await screen.findByText(t.runErrorTitle)).toBeTruthy();
  await user.click(screen.getByRole("button", { name: messages.ErrorState.retry }));
  expect(await screen.findByText("Короткий вывод")).toBeTruthy();
  expect(screen.queryByText(t.runErrorTitle)).toBeNull();
  expect(document.activeElement).toBe(button());
});

it("«Создать задачу» открывает обычную форму с заполненным названием", async () => {
  action.mockResolvedValue(done());
  const user = userEvent.setup();
  renderRunner();
  await user.click(button());
  await user.click(await screen.findByRole("button", { name: t.createTask }));
  const title = await screen.findByRole<HTMLInputElement>("textbox", {
    name: new RegExp(messages.TaskForm.fields.title),
  });
  expect(title.value).toBe("Оценить автозаполнение");
});

it("предложение выполняется только после «Подтвердить», результат остаётся на экране", async () => {
  const proposal: ProposalView = {
    id: "p1",
    status: "pending",
    staleReason: null,
    title: "Передать задачу",
    reason: "Перегруз",
    task: null,
    decidedByName: null,
    decidedAtLabel: null,
    canDecide: true,
  };
  action.mockResolvedValue(done({ ...RESULT, note: "Посчитано по правилам." }, [proposal]));
  const decide = vi.mocked(decideProposalAction).mockResolvedValue({
    success: true,
    proposal: {
      ...proposal,
      status: "confirmed",
      decidedByName: "Алина",
      decidedAtLabel: "28 дек.",
    },
  });
  const user = userEvent.setup();
  renderRunner();
  await user.click(button());
  const card = await screen.findByRole("group", { name: "Передать задачу" });
  // Своя пометка вместо «это готовый пример»: данные проекта сервис прочитал.
  expect(screen.getByText("Посчитано по правилам.")).toBeTruthy();
  expect(screen.queryByText(t.demoNote)).toBeNull();
  expect(decide).not.toHaveBeenCalled();

  await user.click(within(card).getByRole("button", { name: "Подтвердить: Передать задачу" }));
  expect(decide).toHaveBeenCalledExactlyOnceWith("p1", "confirm");
  expect(await within(card).findByText("Подтверждено: Алина, 28 дек.")).toBeTruthy();
  expect(screen.getByText("Короткий вывод")).toBeTruthy();
});

it("«Сделать разбор» открывает заполненную форму; после сохранения вместо кнопки ссылка", async () => {
  const anomaly = { product: "payments", key: "conversion", day: "2026-12-14" } as const;
  const other = { ...anomaly, key: "failed" } as const;
  const draft = { title: "Разбор: платежи", problem: "Раз\nДва", entryId: null };
  const ready = { ...draft, anomaly: other, entryId: "e9" };
  action.mockResolvedValue(done(RESULT, [], [{ ...draft, anomaly }, ready]));
  const save = vi.mocked(createAnomalyCaseAction).mockImplementation(async (_ref, state) => ({
    ...state,
    savedId: "e1",
  }));
  const user = userEvent.setup();
  renderRunner();
  await user.click(button());
  const c = messages.AnomalyExplanation.case;
  // У второй аномалии разбор уже есть.
  const links = () =>
    screen
      .getAllByRole("link", { name: messages.MetricAnomaly.openCase })
      .map((link) => link.getAttribute("href"));
  await user.click(await screen.findByRole("button", { name: c.create }));
  expect(save).not.toHaveBeenCalled();

  const dialog = await screen.findByRole("dialog", { name: c.sheetTitle });
  const problem = within(dialog).getByRole<HTMLTextAreaElement>("textbox", { name: /Проблема/ });
  expect(problem.value).toBe("Раз\nДва");
  await user.type(problem, "!");
  await user.click(
    within(dialog).getByRole("button", { name: messages.Knowledge.form.createSubmit }),
  );
  await vi.waitFor(() => expect(push).toHaveBeenCalledWith("/knowledge/e1"));
  const [ref, , formData] = save.mock.calls[0];
  expect(ref).toEqual(anomaly);
  expect(formData.get("type")).toBe("case");
  expect(formData.get("problem")).toMatch(/Два!$/);
  // Панель закрылась, и страница под ней снова доступна.
  await vi.waitFor(() => expect(links()).toEqual(["/knowledge/e1", "/knowledge/e9"]));
  expect(screen.queryByRole("button", { name: c.create })).toBeNull();
});
