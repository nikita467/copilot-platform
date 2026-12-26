import { describe, expect, it } from "vitest";

import messages from "@/messages/ru.json";
import { parseEntryForm } from "@/modules/knowledge/entry-form-schema";
import { parseLinkForm, toTargetValue } from "@/modules/knowledge/link-form-schema";
import { getLinkLabel, groupLinks } from "@/modules/knowledge/link-groups";
import {
  ENTRY_BODY_MAX_LENGTH,
  ENTRY_TITLE_MAX_LENGTH,
  type KnowledgeLink,
} from "@/modules/knowledge/types";

const ID = "a2000000-0000-4000-8000-000000000001";
const e = messages.Knowledge.form.errors;
const le = messages.Knowledge.links.errors;

describe("форма записи", () => {
  const valid = { title: "Релиз", type: "agreement", body: "Текст" };

  it("обрезает пробелы и приводит переносы строк к одному виду", () => {
    expect(parseEntryForm({ ...valid, title: "  Релиз ", body: " Раз\r\nДва \r\n" })).toEqual({
      success: true,
      data: { title: "Релиз", type: "agreement", body: "Раз\nДва" },
    });
  });

  it("пустая форма: по ошибке у каждого поля", () => {
    const errors = { title: e.titleRequired, type: e.type, body: e.bodyRequired };
    expect(parseEntryForm({})).toEqual({ success: false, fieldErrors: errors });
    expect(parseEntryForm({ title: " ", type: "", body: "\r\n" })).toEqual({
      success: false,
      fieldErrors: errors,
    });
  });

  it("границы длины и неизвестный тип", () => {
    const title = "я".repeat(ENTRY_TITLE_MAX_LENGTH);
    const body = "я".repeat(ENTRY_BODY_MAX_LENGTH);
    expect(parseEntryForm({ ...valid, title, body }).success).toBe(true);
    expect(parseEntryForm({ title: `${title}я`, type: "hack", body: `${body}я` })).toEqual({
      success: false,
      fieldErrors: {
        title: "Название не длиннее 120 символов",
        type: e.type,
        body: "Текст не длиннее 10000 символов",
      },
    });
  });
});

describe("форма связи", () => {
  it.each(["entry", "task", "agent"] as const)("цель вида %s", (kind) => {
    const target = { kind, id: ID };
    expect(parseLinkForm({ type: "affects", target: toTargetValue(target) })).toEqual({
      success: true,
      data: { type: "affects", target },
    });
  });

  it.each(["", ID, `user:${ID}`, "task:1", `task:${ID}:1`, null])("мусор в цели: %s", (target) => {
    expect(parseLinkForm({ type: "affects", target })).toEqual({
      success: false,
      fieldErrors: { target: le.target },
    });
  });

  it("неизвестный тип", () => {
    expect(parseLinkForm({ type: "blocks", target: `task:${ID}` })).toEqual({
      success: false,
      fieldErrors: { type: le.type },
    });
  });
});

describe("подписи связей", () => {
  const link = (id: string, patch: Partial<KnowledgeLink>): KnowledgeLink => ({
    id,
    type: "relates_to",
    direction: "out",
    object: { kind: "task", id: ID, title: "Задача" },
    ...patch,
  });

  it("у направленной связи подпись зависит от стороны", () => {
    expect(getLinkLabel({ type: "based_on", direction: "out" })).toBe("Основано на");
    expect(getLinkLabel({ type: "based_on", direction: "in" })).toBe("Стало основой для");
    expect(getLinkLabel({ type: "affects", direction: "out" })).toBe("Влияет на");
    expect(getLinkLabel({ type: "affects", direction: "in" })).toBe("Зависит от");
  });

  it("«Связано с» в обе стороны — одна группа", () => {
    const groups = groupLinks([
      link("1", {}),
      link("2", { type: "affects" }),
      link("3", { direction: "in" }),
    ]);
    expect(groups.map(({ label, links }) => [label, links.map(({ id }) => id)])).toEqual([
      ["Связано с", ["1", "3"]],
      ["Влияет на", ["2"]],
    ]);
  });
});
