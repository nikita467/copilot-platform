import { describe, expect, it } from "vitest";

import messages from "@/messages/ru.json";

import {
  newRetroCardSchema,
  parseDecisionForm,
  parseRoomEntityId,
  retroCardTextSchema,
  voteSchema,
} from "./room-input-schema";

const e = messages.Rooms.room.errors;

describe("карточка ретро", () => {
  it("текст обрезается, переносы \\r\\n становятся \\n", () => {
    expect(retroCardTextSchema.parse("  Первое\r\nВторое  ")).toBe("Первое\nВторое");
  });

  it.each([
    ["", e.cardRequired],
    ["   ", e.cardRequired],
    [undefined, e.cardRequired],
    ["я".repeat(501), "Карточка не длиннее 500 символов"],
  ])("текст «%s» — ошибка «%s»", (raw, message) => {
    const result = retroCardTextSchema.safeParse(raw);
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe(message);
  });

  it("500 символов — ещё можно", () => {
    expect(retroCardTextSchema.safeParse("я".repeat(500)).success).toBe(true);
  });

  it("колонка только одна из трёх", () => {
    expect(newRetroCardSchema.parse({ column: "try_next", text: "Идея" })).toEqual({
      column: "try_next",
      text: "Идея",
    });
    const result = newRetroCardSchema.safeParse({ column: "other", text: "Идея" });
    expect(result.error?.issues[0].message).toBe(e.column);
  });
});

describe("parseRoomEntityId", () => {
  it("пропускает только uuid", () => {
    const id = "a4000000-0000-4000-8000-000000000001";
    expect(parseRoomEntityId(id)).toBe(id);
    expect(parseRoomEntityId("1; drop table rooms")).toBeNull();
    expect(parseRoomEntityId(undefined)).toBeNull();
  });
});

describe("voteSchema", () => {
  it.each(["1", "8", "40"])("значение со шкалы «%s» — число", (raw) => {
    expect(voteSchema.parse({ hours: raw }).hours).toBe(Number(raw));
  });

  it.each(["3", "0", "", "8.5", "abc", null])("«%s» не со шкалы — ошибка", (raw) => {
    const result = voteSchema.safeParse({ hours: raw });
    expect(result.success).toBe(false);
  });
});

describe("parseDecisionForm", () => {
  it("текст обрезается, пустая оценка — решение без часов", () => {
    expect(parseDecisionForm({ text: "  Берём в спринт  ", hours: " " })).toEqual({
      success: true,
      data: { text: "Берём в спринт", hours: null },
    });
  });

  it("оценка с шагом полчаса", () => {
    expect(parseDecisionForm({ text: "Да", hours: "10.5" })).toMatchObject({
      data: { hours: 10.5 },
    });
  });

  it.each(["0", "10.3", "1000", "много"])("оценка «%s» — ошибка у поля часов", (hours) => {
    expect(parseDecisionForm({ text: "Да", hours })).toEqual({
      success: false,
      fieldErrors: { text: undefined, hours: e.hours },
    });
  });

  it("без текста решения нельзя", () => {
    expect(parseDecisionForm({ text: "   " })).toMatchObject({
      fieldErrors: { text: e.decisionRequired },
    });
  });

  it("слишком длинный текст", () => {
    expect(parseDecisionForm({ text: "а".repeat(2001) })).toMatchObject({
      fieldErrors: { text: "Решение не длиннее 2000 символов" },
    });
  });
});
