// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  addLinkAction,
  createEntryAction,
  removeLinkAction,
  updateEntryAction,
} from "@/app/(app)/knowledge/actions";
import { INITIAL_LINK_FORM_STATE, initialEntryFormState } from "@/app/(app)/knowledge/form-state";
import messages from "@/messages/ru.json";
import type { KnowledgeEntryCard, KnowledgeLink, LinkTargets } from "@/modules/knowledge/types";

import { EditEntryButton } from "./edit-entry-button";
import { EntryDetails } from "./entry-details";
import { NewEntryButton } from "./new-entry-button";
import { RelatedSection } from "./related-section";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/app/(app)/knowledge/actions", () => ({
  addLinkAction: vi.fn(),
  createEntryAction: vi.fn(),
  removeLinkAction: vi.fn(),
  updateEntryAction: vi.fn(),
}));

const t = messages.Knowledge;

beforeEach(() => {
  vi.resetAllMocks();
});
afterEach(cleanup);

describe("RelatedSection", () => {
  const links: KnowledgeLink[] = [
    {
      id: "l1",
      type: "based_on",
      direction: "out",
      object: { kind: "entry", id: "e2", title: "Исследование" },
    },
    {
      id: "l2",
      type: "affects",
      direction: "out",
      object: { kind: "task", id: "t1", title: "Экран оплаты" },
    },
    {
      id: "l3",
      type: "relates_to",
      direction: "in",
      object: { kind: "agent", id: "a1", title: "Аналитик" },
    },
  ];
  const targets: LinkTargets = {
    entry: [{ id: "e2", title: "Исследование" }],
    task: [{ id: "t1", title: "Экран оплаты" }],
    agent: [],
  };
  const renderSection = (items = links) =>
    render(<RelatedSection entryId="e1" links={items} targets={targets} />);
  const targetSelect = () =>
    screen.getByRole<HTMLSelectElement>("combobox", { name: new RegExp(t.links.fields.target) });
  const submit = () => screen.getByRole("button", { name: t.links.submit });

  it("связи под подписями ведут на страницы записи, задачи и агента", () => {
    renderSection();
    const hrefIn = (label: string) =>
      within(screen.getByRole("list", { name: label }))
        .getByRole("link")
        .getAttribute("href");
    expect(hrefIn("Основано на")).toBe("/knowledge/e2");
    expect(hrefIn("Влияет на")).toBe("/tasks/t1");
    expect(hrefIn("Связано с")).toBe("/agents/a1");
  });

  it("без связей — подсказка, форма на месте", () => {
    renderSection([]);
    expect(screen.getByText(t.links.empty)).toBeTruthy();
    expect(submit()).toBeTruthy();
  });

  it("только просмотр: ссылки на месте, формы и «Убрать» нет", () => {
    render(<RelatedSection entryId="e1" links={links} targets={null} />);
    expect(screen.getAllByRole("link")).toHaveLength(links.length);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByRole("combobox")).toBeNull();
  });

  it("только просмотр без связей: подсказка не зовёт добавить", () => {
    render(<RelatedSection entryId="e1" links={[]} targets={null} />);
    expect(screen.getByText(t.links.emptyReadOnly)).toBeTruthy();
    expect(screen.queryByText(t.links.empty)).toBeNull();
  });

  it("дубль: ошибка связана с полем, фокус на нём, выбор сохранён", async () => {
    vi.mocked(addLinkAction).mockResolvedValue({
      ...INITIAL_LINK_FORM_STATE,
      fieldErrors: { target: t.links.errors.duplicate },
    });
    const user = userEvent.setup();
    renderSection();
    await user.selectOptions(targetSelect(), "task:t1");
    await user.click(submit());
    const error = await screen.findByText(t.links.errors.duplicate);
    expect(targetSelect().getAttribute("aria-describedby")).toBe(error.id);
    expect(document.activeElement).toBe(targetSelect());
    expect(targetSelect().value).toBe("task:t1");
  });

  it("связь добавлена: сообщение, выбор очищен", async () => {
    vi.mocked(addLinkAction).mockResolvedValue({ ...INITIAL_LINK_FORM_STATE, added: true });
    const user = userEvent.setup();
    renderSection();
    await user.selectOptions(targetSelect(), "task:t1");
    await user.click(submit());
    expect(await screen.findByText(t.links.added)).toBeTruthy();
    expect(targetSelect().value).toBe("");
    const [entryId, , formData] = vi.mocked(addLinkAction).mock.calls[0];
    expect([entryId, formData.get("type"), formData.get("target")]).toEqual([
      "e1",
      "based_on",
      "task:t1",
    ]);
  });

  it("у кнопки удаления понятное имя; после успеха фокус на заголовке блока", async () => {
    vi.mocked(removeLinkAction).mockResolvedValue({ error: null });
    renderSection();
    const name = "Убрать связь: Влияет на «Экран оплаты»";
    await userEvent.setup().click(screen.getByRole("button", { name }));
    expect(removeLinkAction).toHaveBeenCalledWith("e1", "l2");
    expect(await screen.findByText(t.links.removed)).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: t.links.title }));
  });

  it("сеть пропала при удалении: ошибка на месте, связь видна", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(removeLinkAction).mockRejectedValue(new Error("нет сети"));
    renderSection();
    await userEvent.setup().click(screen.getByRole("button", { name: /Влияет на/ }));
    expect(await screen.findByText(t.links.errors.save)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Экран оплаты" })).toBeTruthy();
  });
});

describe("форма записи", () => {
  const field = (label: string) =>
    screen.findByRole<HTMLInputElement>("textbox", { name: new RegExp(label) });

  it("ошибка: фокус на поле, введённый текст не пропал; потом успех открывает запись", async () => {
    const values = { title: "", type: "metric", body: "Длинный текст" };
    vi.mocked(createEntryAction).mockResolvedValueOnce({
      ...initialEntryFormState(values),
      fieldErrors: { title: t.form.errors.titleRequired },
    });
    vi.mocked(createEntryAction).mockResolvedValueOnce({
      ...initialEntryFormState(values),
      savedId: "e9",
    });
    const user = userEvent.setup();
    render(<NewEntryButton />);
    await user.click(screen.getByRole("button", { name: t.newEntry }));
    await user.type(await field(t.form.fields.body), "Длинный текст");
    await user.click(screen.getByRole("button", { name: t.form.createSubmit }));

    expect(await screen.findByText(t.form.errors.titleRequired)).toBeTruthy();
    const title = await field(t.form.fields.title);
    expect(document.activeElement).toBe(title);
    expect(title.getAttribute("aria-invalid")).toBe("true");
    expect((await field(t.form.fields.body)).value).toBe("Длинный текст");

    await user.click(screen.getByRole("button", { name: t.form.createSubmit }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/knowledge/e9"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("правка: в форме текущие поля, после сохранения — подтверждение", async () => {
    const entry = {
      id: "e1",
      title: "Релиз",
      type: "agreement",
      body: "Раз\nДва",
      review: null,
    } as const;
    vi.mocked(updateEntryAction).mockResolvedValue({
      ...initialEntryFormState({}),
      savedId: "e1",
    });
    const user = userEvent.setup();
    render(<EditEntryButton entry={entry} />);
    await user.click(screen.getByRole("button", { name: t.form.edit }));
    expect((await field(t.form.fields.title)).value).toBe("Релиз");
    expect((await field(t.form.fields.body)).value).toBe("Раз\nДва");
    expect(screen.getByRole<HTMLSelectElement>("combobox").value).toBe("agreement");
    await user.click(screen.getByRole("button", { name: t.form.editSubmit }));
    expect(await screen.findByText(t.form.saved)).toBeTruthy();
    expect(vi.mocked(updateEntryAction).mock.calls[0][0]).toBe("e1");
  });
});

describe("разбор", () => {
  const typeSelect = () => screen.getByRole<HTMLSelectElement>("combobox");
  const visibleFields = () =>
    screen.getAllByRole("textbox").map((field) => field.getAttribute("name"));

  it("новая запись: тип меняет поля, введённое не теряется, отправляется всё", async () => {
    vi.mocked(createEntryAction).mockResolvedValue({ ...initialEntryFormState({}), savedId: "e9" });
    const user = userEvent.setup();
    render(<NewEntryButton />);
    await user.click(screen.getByRole("button", { name: t.newEntry }));
    await screen.findByRole("dialog");
    expect(visibleFields()).toEqual(["title", "body"]);

    await user.type(screen.getByRole("textbox", { name: /Текст/ }), "Черновик");
    await user.selectOptions(typeSelect(), "case");
    expect(visibleFields()).toEqual(["title", "problem", "actions", "result"]);
    await user.type(screen.getByRole("textbox", { name: /Проблема/ }), "Оплата падала");

    await user.selectOptions(typeSelect(), "decision");
    expect(screen.getByRole<HTMLTextAreaElement>("textbox", { name: /Текст/ }).value).toBe(
      "Черновик",
    );
    await user.selectOptions(typeSelect(), "case");
    await user.click(screen.getByRole("button", { name: t.form.createSubmit }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/knowledge/e9"));
    const formData = vi.mocked(createEntryAction).mock.calls[0][1];
    expect([formData.get("type"), formData.get("problem"), formData.get("result")]).toEqual([
      "case",
      "Оплата падала",
      "",
    ]);
  });

  it("нет проблемы: фокус на поле, ошибка связана с ним", async () => {
    vi.mocked(createEntryAction).mockResolvedValue({
      ...initialEntryFormState({ title: "Разбор", type: "case" }),
      fieldErrors: { problem: t.form.errors.problemRequired },
    });
    const user = userEvent.setup();
    render(<NewEntryButton />);
    await user.click(screen.getByRole("button", { name: t.newEntry }));
    await screen.findByRole("dialog");
    await user.selectOptions(typeSelect(), "case");
    await user.click(screen.getByRole("button", { name: t.form.createSubmit }));
    const error = await screen.findByText(t.form.errors.problemRequired);
    const problem = screen.getByRole("textbox", { name: /Проблема/ });
    expect(problem.getAttribute("aria-describedby")).toBe(error.id);
    expect(document.activeElement).toBe(problem);
  });

  it("правка: тип один, у обычной записи разбора в списке нет", async () => {
    const user = userEvent.setup();
    const content = { type: "case", problem: "Проблема", actions: null, result: "Итог" } as const;
    const { rerender } = render(
      <EditEntryButton
        key="case"
        entry={{ id: "e1", title: "Разбор", review: null, ...content }}
      />,
    );
    await user.click(screen.getByRole("button", { name: t.form.edit }));
    await screen.findByRole("dialog");
    const options = () => [...typeSelect().options].map(({ value }) => value);
    expect(options()).toEqual(["case"]);
    expect(screen.getByText(t.form.typeLocked.case)).toBeTruthy();
    expect(screen.getByRole<HTMLTextAreaElement>("textbox", { name: /Результат/ }).value).toBe(
      "Итог",
    );

    rerender(
      <EditEntryButton
        key="text"
        entry={{ id: "e2", title: "Релиз", type: "agreement", body: "Текст", review: null }}
      />,
    );
    await user.click(screen.getByRole("button", { name: t.form.edit }));
    await screen.findByRole("dialog");
    expect(options()).toEqual(["decision", "research", "metric", "agreement"]);
  });

  it("страница: три поля по порядку, пустое помечено", () => {
    render(
      <EntryDetails
        entry={{
          id: "e1",
          title: "Разбор: оплата",
          type: "case",
          problem: "Раз\nДва",
          actions: "Починили",
          result: null,
          authorName: "Алина",
          createdAt: "2026-12-15T12:00:00.000Z",
          links: [],
          review: null,
          authorId: "m1",
          anomaly: { product: "payments", key: "conversion", day: "2026-12-14" },
          version: "v1",
        }}
        canEdit={false}
        reviewerId={null}
      />,
    );
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      "Проблема",
      "Что сделали",
      "Результат",
    ]);
    expect(screen.getByText("Починили")).toBeTruthy();
    expect(screen.getByText("Платежи, конверсия, 14 дек.")).toBeTruthy();
    expect(screen.getAllByText(t.case.empty)).toHaveLength(1);
  });
});

it("запись: правка — только если роль может, иначе объяснение на её месте", () => {
  const entry: KnowledgeEntryCard = {
    id: "e1",
    title: "Решение",
    type: "decision",
    body: "Текст",
    authorName: "Алина",
    createdAt: "2026-12-15T12:00:00.000Z",
    links: [],
    review: null,
    authorId: "m1",
    anomaly: null,
    version: "v1",
  };
  const { rerender } = render(<EntryDetails entry={entry} canEdit reviewerId={null} />);
  expect(screen.getByRole("button")).toBeTruthy();
  expect(screen.queryByText(`${t.anomaly}:`)).toBeNull();
  expect(screen.queryByText(messages.Auth.readOnly)).toBeNull();

  rerender(<EntryDetails entry={entry} canEdit={false} reviewerId={null} />);
  expect(screen.queryByRole("button")).toBeNull();
  expect(screen.getByText(messages.Auth.readOnly)).toBeTruthy();
});
