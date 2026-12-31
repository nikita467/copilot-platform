import { describe, expect, it } from "vitest";

import messages from "@/messages/ru.json";
import {
  parseSprintEntityId,
  parseSprintForm,
  sprintTaskIdsSchema,
} from "@/modules/sprints/sprint-form-schema";
import {
  MAX_TASKS_PER_ADD,
  SPRINT_GOAL_MAX_LENGTH,
  SPRINT_TITLE_MAX_LENGTH,
} from "@/modules/sprints/types";

const e = messages.Sprints.form.errors;
const VALID = { title: " Спринт 26 ", goal: "", startDate: "2027-01-04", endDate: "2027-01-17" };
const UUID = "a9000000-0000-4000-8000-000000000001";

const errorsOf = (values: Record<string, string>) => {
  const result = parseSprintForm({ ...VALID, ...values });
  return result.success ? {} : result.fieldErrors;
};

describe("parseSprintForm", () => {
  it("обрезает пробелы, пустая цель — null, переносы приводит к \\n", () => {
    expect(parseSprintForm(VALID)).toEqual({
      success: true,
      data: { title: "Спринт 26", goal: null, startDate: "2027-01-04", endDate: "2027-01-17" },
    });
    expect(parseSprintForm({ ...VALID, goal: " а\r\nб " })).toMatchObject({
      data: { goal: "а\nб" },
    });
  });

  it("однодневный спринт можно, конец раньше начала — нельзя", () => {
    expect(errorsOf({ endDate: "2027-01-04" })).toEqual({});
    expect(errorsOf({ endDate: "2027-01-03" })).toEqual({ endDate: e.endBeforeStart });
  });

  it.each(["", "2027-02-30", "04.01.2027", "0026-01-04"])("дата «%s» не подходит", (startDate) => {
    expect(errorsOf({ startDate }).startDate).toBe(e.dateInvalid);
  });

  it("название обязательно, длинное не проходит, цель тоже ограничена", () => {
    expect(errorsOf({ title: "  " }).title).toBe(e.titleRequired);
    expect(errorsOf({ title: "я".repeat(SPRINT_TITLE_MAX_LENGTH + 1) }).title).toContain("80");
    expect(errorsOf({ goal: "я".repeat(SPRINT_GOAL_MAX_LENGTH + 1) }).goal).toContain("300");
  });

  it("пустая форма — ошибка у каждого обязательного поля", () => {
    expect(parseSprintForm({})).toEqual({
      success: false,
      fieldErrors: {
        title: e.titleRequired,
        startDate: e.dateInvalid,
        endDate: e.dateInvalid,
      },
    });
  });
});

it("id и список задач: только uuid, список не пустой и не огромный", () => {
  expect(parseSprintEntityId(UUID)).toBe(UUID);
  for (const raw of ["1", null, { id: UUID }]) expect(parseSprintEntityId(raw)).toBeNull();
  expect(sprintTaskIdsSchema.safeParse([UUID]).success).toBe(true);
  for (const raw of [[], ["x"], Array(MAX_TASKS_PER_ADD + 1).fill(UUID)]) {
    expect(sprintTaskIdsSchema.safeParse(raw).success).toBe(false);
  }
});
