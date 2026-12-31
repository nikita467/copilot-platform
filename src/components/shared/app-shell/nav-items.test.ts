import { describe, expect, it } from "vitest";

import {
  findSection,
  getSection,
  HOME_HREF,
  isActivePath,
  NAV_ITEMS,
} from "@/components/shared/app-shell/nav-items";

describe("NAV_ITEMS", () => {
  it("содержит 10 разделов в нужном порядке", () => {
    expect(NAV_ITEMS.map((item) => item.label)).toEqual([
      "Дашборд",
      "Задачи",
      "Спринты",
      "Команда",
      "Агенты",
      "AI-сервисы",
      "Комнаты",
      "База знаний",
      "Уведомления",
      "Настройки",
    ]);
  });

  it("у каждого раздела свой адрес", () => {
    const hrefs = NAV_ITEMS.map((item) => item.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
    for (const item of NAV_ITEMS) {
      expect(item.href).toMatch(/^\/[a-z-]+$/);
    }
  });

  it("главная ведёт на дашборд", () => {
    expect(HOME_HREF).toBe(getSection("dashboard").href);
  });
});

describe("isActivePath", () => {
  it("подсвечивает раздел на его странице и на вложенных", () => {
    expect(isActivePath("/tasks", "/tasks")).toBe(true);
    expect(isActivePath("/tasks/123", "/tasks")).toBe(true);
  });

  it("не путает похожие адреса", () => {
    expect(isActivePath("/task", "/tasks")).toBe(false);
    expect(isActivePath("/tasks-archive", "/tasks")).toBe(false);
    expect(isActivePath("/", "/tasks")).toBe(false);
  });
});

describe("findSection", () => {
  it("находит раздел по адресу", () => {
    expect(findSection("/knowledge")?.label).toBe("База знаний");
    expect(findSection("/rooms/retro-42")?.label).toBe("Комнаты");
  });

  it("на неизвестном адресе ничего не находит", () => {
    expect(findSection("/unknown")).toBeUndefined();
    expect(findSection("/")).toBeUndefined();
  });
});
