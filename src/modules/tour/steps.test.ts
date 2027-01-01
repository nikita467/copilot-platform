import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import messages from "@/messages/ru.json";
import { TOUR_ENTRY_ID, TOUR_ROOM_ID, TOUR_TASK_ID } from "@/modules/tour/service";
import {
  getTourHref,
  parseTourStep,
  TOUR_BLOCKS,
  TOUR_START_HREF,
  TOUR_STEPS,
} from "@/modules/tour/steps";
import { demoTaskId } from "@/seed/demo-data";
import { DEMO_KNOWLEDGE_ENTRIES } from "@/seed/demo-knowledge";
import { DEMO_PROPOSALS } from "@/seed/demo-proposals";
import { ROOM_IDS } from "@/seed/demo-rooms";

describe("адреса шагов", () => {
  it("ведут к демо-записям", () => {
    const targets = { taskId: "t2", roomId: "r1", entryId: "e1" };
    expect(TOUR_STEPS.map((step) => getTourHref(step, targets))).toEqual([
      "/dashboard?tour=conversion",
      "/tasks?view=board&tour=board",
      "/team?tour=suggest",
      "/team?tour=confirm",
      "/tasks/t2?tour=journal",
      "/rooms/r1?tour=room",
      "/knowledge/e1?tour=knowledge",
      "/dashboard/report?tour=report",
    ]);
    expect(TOUR_START_HREF).toBe("/dashboard?tour=conversion");
  });

  it("без демо-записей ведут к спискам", () => {
    const targets = { taskId: null, roomId: null, entryId: null };
    expect(getTourHref("journal", targets)).toBe("/tasks?tour=journal");
    expect(getTourHref("room", targets)).toBe("/rooms?tour=room");
    expect(getTourHref("knowledge", targets)).toBe("/knowledge?tour=knowledge");
  });
});

it("неизвестный шаг в адресе — экскурсии нет", () => {
  expect(parseTourStep("board")).toBe("board");
  for (const raw of [null, "", "Board", "constructor"]) expect(parseTourStep(raw)).toBeNull();
});

it("экскурсия и демо-данные говорят об одном и том же", () => {
  expect(TOUR_TASK_ID).toBe(demoTaskId(2));
  expect(TOUR_ROOM_ID).toBe(ROOM_IDS.release);
  // Шаг говорит про три поля и «Проверено»: у записи должно быть и то и другое.
  expect(DEMO_KNOWLEDGE_ENTRIES.find(({ id }) => id === TOUR_ENTRY_ID)).toMatchObject({
    type: "case",
    actions: expect.any(String),
    result: expect.any(String),
    review: expect.any(Object),
  });
  const { title, reason } = messages.Tour.example;
  expect(DEMO_PROPOSALS[0]).toMatchObject({ title, reason });
});

it("у каждого блока есть рамка в globals.css", () => {
  const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");
  for (const block of TOUR_BLOCKS) {
    expect(css).toContain(`html:has([data-tour-active="${block}"]) [data-tour="${block}"]`);
  }
});
