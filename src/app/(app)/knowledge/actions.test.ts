import { beforeEach, describe, expect, it, vi } from "vitest";

import type { LinkTargetKind } from "@/modules/knowledge/types";
import messages from "@/messages/ru.json";
import * as service from "@/modules/knowledge/service";

import { createAnomalyCase } from "@/modules/knowledge/anomaly-case-service";
import * as reviewService from "@/modules/knowledge/review-service";

import {
  addLinkAction,
  createAnomalyCaseAction,
  createEntryAction,
  removeLinkAction,
  reviewEntryAction,
  unreviewEntryAction,
  updateEntryAction,
} from "./actions";
import { INITIAL_LINK_FORM_STATE, initialEntryFormState } from "./form-state";
import { buildKnowledgeHref, parseKnowledgeId, parseKnowledgeQuery } from "./query";

const revalidatePath = vi.hoisted(() => vi.fn());
vi.mock("next/cache", () => ({ revalidatePath }));
const ME = { memberId: "me", role: "member" } as const;
vi.mock("@/lib/current-member", () => ({ getCurrentActor: async () => ME }));
vi.mock("@/modules/knowledge/service", () => ({
  addKnowledgeLink: vi.fn(),
  createKnowledgeEntry: vi.fn(),
  removeKnowledgeLink: vi.fn(),
  updateKnowledgeEntry: vi.fn(),
}));

vi.mock("@/modules/knowledge/anomaly-case-service", () => ({ createAnomalyCase: vi.fn() }));
vi.mock("@/modules/knowledge/review-service", () => ({
  reviewKnowledgeEntry: vi.fn(),
  unreviewKnowledgeEntry: vi.fn(),
}));

const ID = "a2000000-0000-4000-8000-000000000001";
const OTHER = "a2000000-0000-4000-8000-000000000002";
const t = messages.Knowledge;
const VALUES = { title: "Релиз", type: "agreement", body: "Текст" };
const START = initialEntryFormState({});
const { createKnowledgeEntry, updateKnowledgeEntry, addKnowledgeLink, removeKnowledgeLink } =
  vi.mocked(service);

function toFormData(values: Record<string, string>): FormData {
  const formData = new FormData();
  for (const [name, value] of Object.entries(values)) formData.set(name, value);
  return formData;
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("форма записи", () => {
  it("создаёт запись, отдаёт её id и обновляет раздел", async () => {
    createKnowledgeEntry.mockResolvedValue({ status: "created", id: ID });
    const state = await createEntryAction(START, toFormData({ ...VALUES, authorId: OTHER }));
    expect(state).toMatchObject({ savedId: ID, formError: null });
    // Автора из браузера не берём.
    expect(createKnowledgeEntry).toHaveBeenCalledWith(VALUES, ME);
    expect(revalidatePath).toHaveBeenCalledWith("/knowledge", "layout");
  });

  it("разбор: поля доходят до сервиса, скрытый текст отбрасывается", async () => {
    createKnowledgeEntry.mockResolvedValue({ status: "created", id: ID });
    const values = { title: "Разбор", type: "case", problem: "Проблема", actions: "", result: "" };
    const state = await createEntryAction(START, toFormData({ ...values, body: "" }));
    expect(state.savedId).toBe(ID);
    expect(createKnowledgeEntry).toHaveBeenCalledWith(
      { ...values, actions: null, result: null },
      ME,
    );
  });

  it("смена типа на разбор и обратно: ошибка у поля «Тип»", async () => {
    updateKnowledgeEntry.mockResolvedValue("type_locked");
    const edit = async (values: Record<string, string>) =>
      (await updateEntryAction(ID, START, toFormData(values))).fieldErrors.type;
    expect(await edit({ title: "Разбор", type: "case", problem: "Проблема" })).toBe(
      t.form.typeLocked.text,
    );
    expect(await edit(VALUES)).toBe(t.form.typeLocked.case);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("ошибки в полях: введённое возвращается, сервис не вызван", async () => {
    const state = await createEntryAction(START, toFormData({ ...VALUES, title: " " }));
    expect(state.fieldErrors.title).toBe(t.form.errors.titleRequired);
    expect(state.values.body).toBe("Текст");
    expect(createKnowledgeEntry).not.toHaveBeenCalled();
  });

  it("сбой базы: понятный текст без подробностей", async () => {
    createKnowledgeEntry.mockRejectedValue(new Error("пароль базы"));
    updateKnowledgeEntry.mockRejectedValue(new Error("пароль базы"));
    const error = { formError: t.form.saveError, savedId: null, values: VALUES };
    expect(await createEntryAction(START, toFormData(VALUES))).toMatchObject(error);
    expect(await updateEntryAction(ID, START, toFormData(VALUES))).toMatchObject(error);
  });

  it.each([
    ["updated", { savedId: ID, formError: null }],
    ["no_changes", { savedId: null, formError: t.form.noChanges }],
    ["not_found", { savedId: null, formError: t.form.notFound }],
  ] as const)("правка: %s", async (result, expected) => {
    updateKnowledgeEntry.mockResolvedValue(result);
    expect(await updateEntryAction(ID, START, toFormData(VALUES))).toMatchObject(expected);
  });

  it("правка с неверным id до сервиса не доходит", async () => {
    const state = await updateEntryAction("1 or 1=1", START, toFormData(VALUES));
    expect(state.formError).toBe(t.form.notFound);
    expect(updateKnowledgeEntry).not.toHaveBeenCalled();
  });
});

describe("разбор аномалии", () => {
  const ANOMALY = { product: "payments", key: "conversion", day: "2026-12-14" } as const;
  const CASE = { title: "Разбор", type: "case", problem: "Проблема" };
  const save = vi.mocked(createAnomalyCase);

  it("сохраняет и обновляет базу знаний и баннер", async () => {
    save.mockResolvedValue({ status: "created", id: ID });
    const state = await createAnomalyCaseAction(ANOMALY, START, toFormData(CASE));
    expect(state.savedId).toBe(ID);
    expect(save).toHaveBeenCalledWith(ANOMALY, { ...CASE, actions: null, result: null }, ME);
    expect(revalidatePath).toHaveBeenCalledWith("/knowledge", "layout");
    expect(revalidatePath).toHaveBeenCalledWith("/dashboard");
  });

  it.each([
    ["exists", messages.AnomalyExplanation.case.errors.exists],
    ["not_anomaly", messages.AnomalyExplanation.case.errors.notAnomaly],
    ["forbidden", messages.Auth.forbidden],
  ] as const)("отказ %s: понятный текст, введённое не пропадает", async (status, formError) => {
    save.mockResolvedValue({ status });
    const state = await createAnomalyCaseAction(ANOMALY, START, toFormData(CASE));
    expect(state).toMatchObject({ formError, savedId: null, values: CASE });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("неверная аномалия, чужой тип и пустая проблема до сервиса не доходят", async () => {
    const send = (anomaly: unknown, values: Record<string, string>) =>
      createAnomalyCaseAction(anomaly as typeof ANOMALY, START, toFormData(values));
    expect((await send({ ...ANOMALY, key: "amount" }, CASE)).formError).not.toBeNull();
    expect((await send({ ...ANOMALY, day: "вчера" }, CASE)).formError).not.toBeNull();
    expect((await send(ANOMALY, VALUES)).fieldErrors.type).toBe(t.form.errors.type);
    expect((await send(ANOMALY, { ...CASE, problem: "" })).fieldErrors.problem).toBe(
      t.form.errors.problemRequired,
    );
    expect(save).not.toHaveBeenCalled();
  });
});

describe("«Проверено»", () => {
  const VERSION = "2026-12-15T12:00:00.000Z";
  const { reviewKnowledgeEntry, unreviewKnowledgeEntry } = vi.mocked(reviewService);

  it.each([
    ["reviewed", t.review.done, false, true],
    ["already_reviewed", t.review.errors.alreadyReviewed, true, true],
    ["changed", t.review.errors.changed, true, true],
    ["incomplete", t.review.errors.incomplete, true, true],
    ["not_found", t.form.notFound, true, true],
    ["forbidden", messages.Auth.forbidden, true, false],
  ] as const)("отметить: %s", async (result, message, isError, refreshed) => {
    reviewKnowledgeEntry.mockResolvedValue(result);
    expect(await reviewEntryAction(ID, VERSION)).toEqual({ message, isError });
    expect(reviewKnowledgeEntry).toHaveBeenCalledWith(ID, VERSION, ME);
    expect(revalidatePath).toHaveBeenCalledTimes(refreshed ? 1 : 0);
  });

  it.each([
    ["unreviewed", t.review.undone, false],
    ["not_reviewed", t.review.errors.notReviewed, true],
  ] as const)("снять: %s", async (result, message, isError) => {
    unreviewKnowledgeEntry.mockResolvedValue(result);
    expect(await unreviewEntryAction(ID)).toEqual({ message, isError });
  });

  it("неверный ввод до сервиса не доходит, сбой базы — без подробностей", async () => {
    for (const state of [
      await reviewEntryAction("nope", VERSION),
      await reviewEntryAction(ID, "вчера"),
      await unreviewEntryAction("nope"),
    ]) {
      expect(state).toEqual({ message: t.form.notFound, isError: true });
    }
    expect(reviewKnowledgeEntry).not.toHaveBeenCalled();
    expect(unreviewKnowledgeEntry).not.toHaveBeenCalled();

    reviewKnowledgeEntry.mockRejectedValue(new Error("пароль базы"));
    expect(await reviewEntryAction(ID, VERSION)).toEqual({
      message: t.review.errors.save,
      isError: true,
    });
  });
});

describe("связи", () => {
  const add = (target: string, entryId = ID) =>
    addLinkAction(
      entryId,
      INITIAL_LINK_FORM_STATE,
      toFormData({ type: "affects", target: target }),
    );

  it.each([
    ["added", { added: true, fieldErrors: {} }],
    ["self", { added: false, fieldErrors: { target: t.links.errors.self } }],
    ["duplicate", { added: false, fieldErrors: { target: t.links.errors.duplicate } }],
    ["target_not_found", { added: false, fieldErrors: { target: t.links.errors.targetNotFound } }],
    ["not_found", { added: false, formError: t.links.errors.notFound }],
  ] as const)("добавление: %s", async (result, expected) => {
    addKnowledgeLink.mockResolvedValue(result);
    expect(await add(`task:${OTHER}`)).toMatchObject(expected);
    expect(addKnowledgeLink).toHaveBeenCalledWith(
      ID,
      { type: "affects", target: { kind: "task", id: OTHER } },
      ME,
    );
  });

  it("неверный ввод до сервиса не доходит", async () => {
    expect((await add("")).fieldErrors.target).toBe(t.links.errors.target);
    expect((await add(`task:${OTHER}`, "nope")).formError).toBe(t.links.errors.notFound);
    expect(await removeLinkAction(ID, "nope")).toEqual({ error: t.links.errors.notFound });
    expect(addKnowledgeLink).not.toHaveBeenCalled();
    expect(removeKnowledgeLink).not.toHaveBeenCalled();
  });

  it("отказ по роли: понятный текст, страница не обновляется", async () => {
    const forbidden = messages.Auth.forbidden;
    createKnowledgeEntry.mockResolvedValue({ status: "forbidden" });
    updateKnowledgeEntry.mockResolvedValue("forbidden");
    addKnowledgeLink.mockResolvedValue("forbidden");
    removeKnowledgeLink.mockResolvedValue("forbidden");

    expect((await createEntryAction(START, toFormData(VALUES))).formError).toBe(forbidden);
    expect((await updateEntryAction(ID, START, toFormData(VALUES))).formError).toBe(forbidden);
    expect((await add(`task:${OTHER}`)).formError).toBe(forbidden);
    expect(await removeLinkAction(ID, OTHER)).toEqual({ error: forbidden });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("удаление: успех, уже убрана, сбой", async () => {
    removeKnowledgeLink.mockResolvedValueOnce("removed");
    expect(await removeLinkAction(ID, OTHER)).toEqual({ error: null });
    removeKnowledgeLink.mockResolvedValueOnce("not_found");
    expect(await removeLinkAction(ID, OTHER)).toEqual({ error: t.links.errors.notFound });
    removeKnowledgeLink.mockRejectedValueOnce(new Error("пароль базы"));
    expect(await removeLinkAction(ID, OTHER)).toEqual({ error: t.links.errors.save });
  });
});

describe("адреса раздела", () => {
  const ALL_KINDS: LinkTargetKind[] = ["entry", "task", "agent"];
  const list = { view: "list", kinds: ALL_KINDS } as const;

  it("верные параметры остаются, неверные заменяются на «все»", () => {
    expect(parseKnowledgeQuery({ type: "metric", q: " оплата " })).toEqual({
      ...list,
      type: "metric",
      q: "оплата",
    });
    const all = { ...list, type: null, q: "" };
    expect(parseKnowledgeQuery({})).toEqual(all);
    expect(parseKnowledgeQuery({ type: "hack", q: "я".repeat(101) })).toEqual(all);
    expect(parseKnowledgeQuery({ type: ["metric", "decision"], q: ["a", "b"] })).toEqual(all);
    expect(parseKnowledgeQuery({ q: "a\0b" })).toEqual(all);
  });

  it("вид и виды узлов: неверный вид — список, неверные виды — все", () => {
    const kindsOf = (view: string, kinds?: string | string[]) =>
      parseKnowledgeQuery({ view, kinds });
    expect(kindsOf("graph")).toMatchObject({ view: "graph", kinds: ALL_KINDS });
    expect(kindsOf("graph", "agent,entry")).toMatchObject({ kinds: ["entry", "agent"] });
    expect(kindsOf("graph", "none")).toMatchObject({ kinds: [] });
    for (const bad of ["", "entry,hack", ["entry", "task"]]) {
      expect(kindsOf("graph", bad)).toMatchObject({ kinds: ALL_KINDS });
    }
    expect(kindsOf("map")).toMatchObject({ view: "list" });
  });

  it("адрес и разбор обратны друг другу", () => {
    const roundTrip = (query: Parameters<typeof buildKnowledgeHref>[0]) => {
      const href = buildKnowledgeHref(query);
      const params = Object.fromEntries(new URLSearchParams(href.split("?")[1]));
      return { href, parsed: parseKnowledgeQuery(params) };
    };
    expect(buildKnowledgeHref({ ...list, type: null, q: "" })).toBe("/knowledge");
    const search = { ...list, type: "decision", q: "100% & «да»" } as const;
    expect(roundTrip(search).parsed).toEqual(search);

    // На графе поиска и типа записи нет, поэтому в адрес они не попадают.
    const graph = { view: "graph", type: "metric", q: "x" } as const;
    expect(roundTrip({ ...graph, kinds: [...ALL_KINDS] }).href).toBe("/knowledge?view=graph");
    for (const kinds of [["task"], ["entry", "agent"], []] as const) {
      const { href, parsed } = roundTrip({ ...graph, kinds: [...kinds] });
      expect(parsed).toEqual({ view: "graph", kinds, type: null, q: "" });
      expect(href).toMatch(/^\/knowledge\?view=graph&kinds=/);
    }
  });

  it("id — только uuid", () => {
    expect(parseKnowledgeId(ID)).toBe(ID);
    expect(parseKnowledgeId("nope")).toBeNull();
  });
});
