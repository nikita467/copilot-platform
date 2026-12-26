import { describe, expect, it } from "vitest";

import type { SearchResults } from "@/modules/search/types";

import { describeResults, isSearchShortcut, isTypingTarget } from "./search-text";

function results(tasks: number, people: number): SearchResults {
  return {
    tasks: Array.from({ length: tasks }, (_, i) => ({
      id: `t${i}`,
      title: `Задача ${i}`,
      displayStatus: "todo" as const,
      assigneeName: null,
    })),
    people: Array.from({ length: people }, (_, i) => ({ id: `p${i}`, fullName: `Человек ${i}` })),
  };
}

describe("describeResults: что озвучит скринридер", () => {
  it("ничего не найдено — с самим запросом", () => {
    expect(describeResults("zzz", results(0, 0))).toBe("Ничего не найдено по запросу «zzz»");
  });

  it("правильные окончания: 1 задача, 2 задачи, 5 задач", () => {
    expect(describeResults("а", results(1, 1))).toBe("Найдено: 1 задача, 1 человек");
    expect(describeResults("а", results(2, 3))).toBe("Найдено: 2 задачи, 3 человека");
    expect(describeResults("а", results(5, 0))).toBe("Найдено: 5 задач, 0 человек");
  });
});

describe("isTypingTarget: когда «/» — просто символ", () => {
  it("в полях ввода и редактируемых блоках — печатает", () => {
    expect(isTypingTarget({ tagName: "INPUT" })).toBe(true);
    expect(isTypingTarget({ tagName: "TEXTAREA" })).toBe(true);
    expect(isTypingTarget({ tagName: "SELECT" })).toBe(true);
    expect(isTypingTarget({ tagName: "DIV", isContentEditable: true })).toBe(true);
  });

  it("на кнопке, ссылке или странице — переход в поиск", () => {
    expect(isTypingTarget({ tagName: "BUTTON" })).toBe(false);
    expect(isTypingTarget({ tagName: "A" })).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });
});

describe("isSearchShortcut: какие нажатия открывают поиск", () => {
  const noModifiers = { ctrlKey: false, altKey: false, metaKey: false };

  it("«/» в английской раскладке", () => {
    expect(isSearchShortcut({ key: "/", code: "Slash", ...noModifiers })).toBe(true);
  });

  it("та же клавиша в русской раскладке, где она даёт точку", () => {
    expect(isSearchShortcut({ key: ".", code: "Slash", ...noModifiers })).toBe(true);
  });

  it("«/», набранный другой клавишей: русская раскладка с Shift, цифровой блок", () => {
    expect(isSearchShortcut({ key: "/", code: "Backslash", ...noModifiers })).toBe(true);
    expect(isSearchShortcut({ key: "/", code: "NumpadDivide", ...noModifiers })).toBe(true);
  });

  it("другие символы не открывают: точка в английской, «?», запятая, «-» в немецкой", () => {
    expect(isSearchShortcut({ key: ".", code: "Period", ...noModifiers })).toBe(false);
    expect(isSearchShortcut({ key: "?", code: "Slash", ...noModifiers })).toBe(false);
    expect(isSearchShortcut({ key: ",", code: "Slash", ...noModifiers })).toBe(false);
    expect(isSearchShortcut({ key: "-", code: "Slash", ...noModifiers })).toBe(false);
  });

  it("с Ctrl, Alt или Cmd — чужое сочетание, в обеих раскладках", () => {
    for (const key of ["/", "."]) {
      const pressed = { key, code: "Slash", ...noModifiers };
      expect(isSearchShortcut({ ...pressed, ctrlKey: true })).toBe(false);
      expect(isSearchShortcut({ ...pressed, altKey: true })).toBe(false);
      expect(isSearchShortcut({ ...pressed, metaKey: true })).toBe(false);
    }
  });
});
