// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import messages from "@/messages/ru.json";
import type { SearchResults } from "@/modules/search/types";

import { MobileSearch } from "./mobile-search";

const t = messages.Search;
const push = vi.hoisted(() => vi.fn());
const fetchMock = vi.fn<typeof fetch>();

vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const FOUND: SearchResults = {
  tasks: [{ id: "t1", title: "Онбординг", displayStatus: "todo", assigneeName: null }],
  people: [{ id: "p1", fullName: "Ольга Орлова" }],
};

beforeEach(() => {
  push.mockClear();
  fetchMock.mockReset();
  fetchMock.mockImplementation(async () => Response.json(FOUND));
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const getTrigger = () => screen.getByRole("button", { name: t.open });
const getField = () => screen.getByRole("combobox", { name: t.label });

async function openSearch() {
  const user = userEvent.setup();
  render(<MobileSearch />);
  await user.click(getTrigger());
  await waitFor(() => expect(document.activeElement).toBe(getField()));
  return user;
}

async function expectClosed() {
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  await waitFor(() => expect(document.activeElement).toBe(getTrigger()));
}

describe("MobileSearch: открыть и закрыть", () => {
  it("лупа сообщает, что открывает окно, и открывает его с фокусом в поле", async () => {
    const user = userEvent.setup();
    render(<MobileSearch />);
    const trigger = getTrigger();
    expect(trigger.getAttribute("aria-haspopup")).toBe("dialog");
    expect(trigger.getAttribute("aria-expanded")).toBe("false");

    await user.click(trigger);

    expect(await screen.findByRole("dialog", { name: t.label })).toBeTruthy();
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    await waitFor(() => expect(document.activeElement).toBe(getField()));
    // findByText: при первом показе Base UI ненадолго добавляет к статусу невидимый символ.
    expect(await screen.findByText(t.hint)).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("Esc закрывает пустой поиск, фокус возвращается на лупу", async () => {
    const user = await openSearch();
    await user.keyboard("{Escape}");
    await expectClosed();
  });

  it("Esc закрывает и поиск с результатами; при новом открытии поле пустое", async () => {
    const user = await openSearch();
    await user.type(getField(), "он");
    await screen.findByRole("option", { name: /Онбординг/ });
    await user.keyboard("{Escape}");
    await expectClosed();

    await user.click(getTrigger());
    await waitFor(() => expect((getField() as HTMLInputElement).value).toBe(""));
  });

  it("«Закрыть» закрывает окно, фокус возвращается на лупу", async () => {
    const user = await openSearch();
    await user.click(screen.getByRole("button", { name: t.close }));
    await expectClosed();
  });

  it("клавиша «/» открывает окно, и после Esc фокус тоже на лупе", async () => {
    vi.spyOn(HTMLElement.prototype, "getClientRects").mockReturnValue([
      new DOMRect(),
    ] as unknown as DOMRectList);
    const user = userEvent.setup();
    render(<MobileSearch />);
    fireEvent.keyDown(document.body, { key: ".", code: "Slash" });
    await waitFor(() => expect(document.activeElement).toBe(getField()));
    await user.keyboard("{Escape}");
    await expectClosed();
  });
});

describe("MobileSearch: результаты", () => {
  it("Enter открывает первый результат и закрывает окно", async () => {
    const user = await openSearch();
    await user.type(getField(), "он");
    await screen.findByRole("option", { name: /Онбординг/ });
    await user.keyboard("{Enter}");
    expect(push).toHaveBeenCalledExactlyOnceWith("/tasks/t1");
    await expectClosed();
  });

  it("стрелкой вниз можно дойти до человека", async () => {
    const user = await openSearch();
    await user.type(getField(), "о");
    await screen.findByRole("option", { name: /Ольга Орлова/ });
    await user.keyboard("{ArrowDown}{Enter}");
    expect(push).toHaveBeenCalledExactlyOnceWith("/tasks?assignee=p1");
  });

  it("ничего не найдено — текст с запросом", async () => {
    fetchMock.mockImplementation(async () => Response.json({ tasks: [], people: [] }));
    const user = await openSearch();
    await user.type(getField(), "zzz");
    expect(await screen.findByText(t.nothingFound.replace("{query}", "zzz"))).toBeTruthy();
  });

  it("после ошибки «Повторить» ищет ещё раз, окно остаётся открытым", async () => {
    fetchMock.mockImplementationOnce(async () =>
      Response.json({ error: t.error }, { status: 500 }),
    );
    const user = await openSearch();
    await user.type(getField(), "он");
    await user.click(await screen.findByRole("option", { name: t.retry }));
    expect(await screen.findByRole("option", { name: /Онбординг/ })).toBeTruthy();
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(push).not.toHaveBeenCalled();
  });
});
