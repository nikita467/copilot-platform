// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { fillTemplate } from "@/lib/fill-template";
import messages from "@/messages/ru.json";
import type { TourStep, TourTargets } from "@/modules/tour/steps";

import { StartTourButton } from "./start-tour-button";
import { TourCard } from "./tour-card";

const nav = vi.hoisted(() => ({ push: vi.fn(), search: "" }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push }),
  useSearchParams: () => new URLSearchParams(nav.search),
}));

const t = messages.Tour;
const TARGETS = { taskId: "t2", roomId: "r1", entryId: "e1" };
const fetchMock = vi.fn<typeof fetch>();
const scrollIntoView = vi.fn();

const page = (targets: TourTargets = TARGETS) => (
  <>
    <StartTourButton />
    <main id="main-content" tabIndex={-1} />
    <TourCard targets={targets} />
  </>
);

function openStep(step: TourStep | null) {
  nav.search = step === null ? "" : `tour=${step}`;
  window.history.replaceState(null, "", `/dashboard?${nav.search}`);
}

const button = (name: string) => screen.getByRole("button", { name });
const card = () => screen.queryByRole("region", { name: t.label });

beforeEach(() => {
  nav.push.mockReset();
  scrollIntoView.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("scrollTo", vi.fn());
  Element.prototype.scrollIntoView = scrollIntoView;
  // В jsdom нет размеров: без этого все блоки считались бы скрытыми.
  Element.prototype.getClientRects = () => [{}] as unknown as DOMRectList;
});

afterEach(() => {
  // Экскурсия ничего не отправляет на сервер ни в одном тесте.
  expect(fetchMock).not.toHaveBeenCalled();
  cleanup();
  vi.unstubAllGlobals();
});

describe("переходы", () => {
  it("без шага в адресе карточки нет, кнопка ведёт на первый шаг", async () => {
    openStep(null);
    render(page());
    expect(card()).toBeNull();
    await userEvent.click(button(t.start));
    expect(nav.push).toHaveBeenCalledWith("/dashboard?tour=conversion", { scroll: false });
  });

  it("«Дальше» и «Назад» открывают соседние шаги", async () => {
    openStep("suggest");
    render(page());
    expect(screen.getByText(fillTemplate(t.progress, { step: 3, total: 8 }))).toBeDefined();
    await userEvent.click(button(t.next));
    expect(nav.push).toHaveBeenLastCalledWith("/team?tour=confirm", { scroll: false });
    await userEvent.click(button(t.back));
    expect(nav.push).toHaveBeenLastCalledWith("/tasks?view=board&tour=board", { scroll: false });
  });

  it("на первом шаге нет «Назад», на последнем вместо «Дальше» — «Завершить»", () => {
    openStep("conversion");
    const { rerender } = render(page());
    expect(screen.queryByRole("button", { name: t.back })).toBeNull();
    openStep("report");
    rerender(page());
    expect(screen.queryByRole("button", { name: t.next })).toBeNull();
    expect(button(t.finish)).toBeDefined();
  });

  it.each(["journal", "room", "knowledge"] as const)("%s: демо-запись удалили", (step) => {
    openStep(step);
    render(page({ taskId: null, roomId: null, entryId: null }));
    expect(screen.getByText(t.fallback[step])).toBeDefined();
  });
});

describe("фокус", () => {
  it("на каждом шаге встаёт на заголовок, текст шага привязан к нему", () => {
    openStep("conversion");
    const { rerender } = render(page());
    for (const step of ["conversion", "board"] as const) {
      openStep(step);
      rerender(page());
      const heading = screen.getByRole("heading", { name: t.steps[step].title });
      expect(document.activeElement).toBe(heading);
      const text = document.getElementById(heading.getAttribute("aria-describedby") ?? "");
      expect(text?.textContent).toBe(t.steps[step].text);
    }
  });

  it.each(["Escape", "кнопка"])(
    "выход (%s) убирает шаг из адреса и возвращает фокус",
    async (way) => {
      openStep("conversion");
      const { rerender } = render(page());
      if (way === "Escape") await userEvent.keyboard("{Escape}");
      else await userEvent.click(button(t.exit));
      expect(window.location.search).toBe("");

      nav.search = window.location.search;
      rerender(page());
      expect(card()).toBeNull();
      expect(document.activeElement).toBe(button(t.start));
    },
  );

  it("ушли через меню — фокус остаётся там, где был", () => {
    openStep("conversion");
    const { rerender } = render(page());
    act(() => screen.getByRole("main").focus());
    openStep(null);
    rerender(page());
    expect(document.activeElement).toBe(screen.getByRole("main"));
  });
});

it("прокручивает к блоку, даже если он появился позже карточки", async () => {
  openStep("board");
  render(page());
  expect(scrollIntoView).not.toHaveBeenCalled();
  const block = document.createElement("div");
  block.dataset.tour = "board";
  screen.getByRole("main").append(block);
  await vi.waitFor(() => expect(scrollIntoView).toHaveBeenCalledTimes(1));
  expect(scrollIntoView.mock.contexts[0]).toBe(block);
});

describe("пример предложения", () => {
  it("на шаге «предлагает» — без кнопок", () => {
    openStep("suggest");
    render(page());
    const example = screen.getByRole("group", { name: t.example.label });
    expect(within(example).getByText(t.example.note)).toBeDefined();
    expect(within(example).queryByRole("button")).toBeNull();
  });

  it.each(["confirm", "reject"] as const)("решение %s живёт только в браузере", async (choice) => {
    openStep("confirm");
    render(page());
    await userEvent.click(button(t.example[choice]));
    const result = screen.getByText(t.example.result[choice]);
    expect(document.activeElement).toBe(result);
    expect(screen.queryByRole("button", { name: t.example.confirm })).toBeNull();
  });
});
