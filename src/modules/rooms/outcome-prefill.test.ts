import { describe, expect, it } from "vitest";

import { ENTRY_TITLE_MAX_LENGTH } from "@/modules/knowledge/types";
import { prefillFromCard, prefillFromDecision, toTitle } from "@/modules/rooms/outcome-prefill";

describe("toTitle", () => {
  it("берёт первую непустую строку", () => {
    expect(toTitle("\n  Берём в релиз  \nВторая строка", 50)).toBe("Берём в релиз");
  });

  it("длинное обрезает с многоточием и укладывается в предел", () => {
    const title = toTitle("Очень длинное название задачи", 10);
    expect(title).toBe("Очень дли…");
    expect(title.length).toBeLessThanOrEqual(10);
  });
});

describe("prefillFromDecision", () => {
  const prefill = prefillFromDecision({
    roomTitle: "Планирование релиза 2.0",
    taskTitle: "Новый онбординг",
    decision: { text: "Берём в релиз 2.0.\nАнимации — во второй итерации.", hours: 10 },
  });

  it("задача: название из решения, статус «К выполнению», оценка не подставляется", () => {
    expect(prefill.task).toEqual({ title: "Берём в релиз 2.0.", status: "todo" });
    expect(prefill.task.estimateHours).toBeUndefined();
  });

  it("запись: тип «Решение», текст решения, оценка и источник", () => {
    expect(prefill.entry).toEqual({
      title: "Решение: Новый онбординг",
      type: "decision",
      body: [
        "Берём в релиз 2.0.",
        "Анимации — во второй итерации.",
        "Итоговая оценка в комнате: 10 ч.",
        "",
        "Источник: комната «Планирование релиза 2.0», решение по задаче «Новый онбординг».",
      ].join("\n"),
    });
  });

  it("разбор: решение — это «Что сделали», проблему пишет человек", () => {
    expect(prefill.case).toEqual({
      title: "Разбор: Новый онбординг",
      type: "case",
      actions: [
        "Решили на встрече: Берём в релиз 2.0.",
        "Анимации — во второй итерации.",
        "",
        "Источник: комната «Планирование релиза 2.0», решение по задаче «Новый онбординг».",
      ].join("\n"),
    });
  });

  it("без оценки строки про часы нет", () => {
    const { entry } = prefillFromDecision({
      roomTitle: "Груминг",
      taskTitle: "Опрос",
      decision: { text: "Переносим", hours: null },
    });
    expect(entry.body).not.toContain("Итоговая оценка");
  });
});

describe("prefillFromCard", () => {
  it("задача и запись «Договорённость» с текстом карточки и источником", () => {
    const prefill = prefillFromCard({
      roomTitle: "Ретро спринта 24",
      column: "try_next",
      authorName: "Мария",
      text: "Фиксировать данные в тестах",
    });
    expect(prefill.case).toBeNull();
    expect(prefill.task).toEqual({ title: "Фиксировать данные в тестах", status: "todo" });
    expect(prefill.entry).toEqual({
      title: "Фиксировать данные в тестах",
      type: "agreement",
      body: "Фиксировать данные в тестах\n\nИсточник: комната «Ретро спринта 24», колонка «Что попробуем», автор — Мария.",
    });
  });

  it("разбор — только из «Что не получилось»: карточка становится проблемой", () => {
    const source = { roomTitle: "Ретро", authorName: "Денис", text: "Макеты опоздали" };
    expect(prefillFromCard({ ...source, column: "went_wrong" }).case).toEqual({
      title: "Разбор: Макеты опоздали",
      type: "case",
      problem:
        "Макеты опоздали\n\nИсточник: комната «Ретро», колонка «Что не получилось», автор — Денис.",
    });
    expect(prefillFromCard({ ...source, column: "went_well" }).case).toBeNull();
  });

  it("длинная карточка: название разбора укладывается в предел", () => {
    const text = "я".repeat(500);
    const draft = prefillFromCard({
      roomTitle: "Ретро",
      column: "went_wrong",
      authorName: "Денис",
      text,
    });
    expect(draft.case?.title).toHaveLength(ENTRY_TITLE_MAX_LENGTH);
    expect(draft.case?.problem).toContain(text);
  });
});
