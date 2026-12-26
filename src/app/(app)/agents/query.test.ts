import { describe, expect, it } from "vitest";

import { buildAgentHref, parseAgentId, parseAgentStatus, parseHistoryFilter } from "./query";

const ID = "f0000000-0000-4000-8000-000000000001";

describe("адрес страницы агента", () => {
  it("фильтр истории: неверное значение — «Все»", () => {
    expect(parseHistoryFilter({ history: "status" })).toBe("status");
    for (const history of [undefined, "", "delete", ["actions", "status"]]) {
      expect(parseHistoryFilter({ history })).toBe("all");
    }
  });

  it("«Все» в адрес не пишем", () => {
    expect(buildAgentHref(ID, "all")).toBe(`/agents/${ID}`);
    expect(buildAgentHref(ID, "actions")).toBe(`/agents/${ID}?history=actions`);
  });

  it("id и статус из браузера: неверное — null", () => {
    expect(parseAgentId(ID)).toBe(ID);
    expect(parseAgentId("1")).toBeNull();
    expect(parseAgentStatus("paused")).toBe("paused");
    expect(parseAgentStatus("deleted")).toBeNull();
    expect(parseAgentStatus(null)).toBeNull();
  });
});
