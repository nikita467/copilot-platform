import { describe, expect, it } from "vitest";

import {
  parseCreateTaskForm,
  parseFormNumber,
  previewRiceScore,
  statusChangeSchema,
  toTaskFormValues,
  type CreateTaskFormValues,
} from "@/modules/tasks/create-task-schema";

const today = "2026-12-05";
const assigneeId = "a0000000-0000-4000-8000-000000000002";

const valid: CreateTaskFormValues = {
  title: "  Упростить экран оплаты  ",
  assigneeId,
  estimateHours: "12,5",
  dueDate: "2026-12-20",
  status: "in_progress",
  riceReach: "2000",
  riceImpact: "2",
  riceConfidence: "80",
  riceEffort: "0,5",
};

function errorsFor(overrides: CreateTaskFormValues) {
  const result = parseCreateTaskForm({ ...valid, ...overrides }, today);
  if (result.success) throw new Error("ожидали ошибку проверки");
  return result.fieldErrors;
}

describe("parseCreateTaskForm: правильный ввод", () => {
  it("обрезает пробелы и превращает строки в числа, запятая — разделитель", () => {
    expect(parseCreateTaskForm(valid, today)).toEqual({
      success: true,
      data: {
        title: "Упростить экран оплаты",
        assigneeId,
        estimateHours: 12.5,
        dueDate: "2026-12-20",
        status: "in_progress",
        riceReach: 2000,
        riceImpact: 2,
        riceConfidence: 80,
        riceEffort: 0.5,
      },
    });
  });

  it("пустые необязательные поля становятся null", () => {
    const result = parseCreateTaskForm(
      {
        title: "Только название",
        assigneeId: "",
        estimateHours: "",
        dueDate: "",
        status: "todo",
        riceReach: " ",
        riceImpact: "",
        riceConfidence: "",
        riceEffort: "",
      },
      today,
    );
    expect(result).toEqual({
      success: true,
      data: {
        title: "Только название",
        assigneeId: null,
        estimateHours: null,
        dueDate: null,
        status: "todo",
        riceReach: null,
        riceImpact: null,
        riceConfidence: null,
        riceEffort: null,
      },
    });
  });

  it("срок сегодня допустим", () => {
    expect(parseCreateTaskForm({ ...valid, dueDate: today }, today).success).toBe(true);
  });
});

describe("parseCreateTaskForm: ошибки у нужных полей", () => {
  it("пустое название", () => {
    expect(errorsFor({ title: "   " })).toEqual({ title: "Введите название" });
  });

  it("слишком длинное название", () => {
    expect(errorsFor({ title: "а".repeat(201) })).toEqual({
      title: "Название не длиннее 200 символов",
    });
  });

  it.each(["-1", "0", "abc", "1e3", "1001", "1,25"])("оценка «%s»", (estimateHours) => {
    expect(errorsFor({ estimateHours })).toEqual({
      estimateHours: "Оценка — число больше 0 и не больше 1000, один знак после запятой",
    });
  });

  it("срок в прошлом", () => {
    expect(errorsFor({ dueDate: "2026-12-04" })).toEqual({
      dueDate: "Срок не может быть в прошлом",
    });
  });

  it.each(["2026-02-30", "20.12.2026", "завтра"])("неверная дата «%s»", (dueDate) => {
    expect(errorsFor({ dueDate })).toEqual({ dueDate: "Введите дату в формате ДД.ММ.ГГГГ" });
  });

  it("статус не из списка, в том числе вычисляемое «Просрочено»", () => {
    expect(errorsFor({ status: "overdue" })).toEqual({ status: "Выберите статус из списка" });
    expect(errorsFor({ status: "" })).toEqual({ status: "Выберите статус из списка" });
  });

  it("исполнитель — не uuid", () => {
    expect(errorsFor({ assigneeId: "drop table" })).toEqual({
      assigneeId: "Выберите исполнителя из списка",
    });
  });

  it("RICE: каждое поле со своим текстом", () => {
    expect(
      errorsFor({ riceReach: "-5", riceImpact: "1.5", riceConfidence: "101", riceEffort: "0" }),
    ).toEqual({
      riceReach: "Охват — целое число от 0",
      riceImpact: "Выберите влияние из списка",
      riceConfidence: "Уверенность — целое число от 0 до 100",
      riceEffort: "Усилия — число больше 0 и не больше 1000, один знак после запятой",
    });
  });

  it("дробный охват и дробная уверенность не проходят", () => {
    expect(errorsFor({ riceReach: "10,5", riceConfidence: "50.5" })).toEqual({
      riceReach: "Охват — целое число от 0",
      riceConfidence: "Уверенность — целое число от 0 до 100",
    });
  });

  it("без названия и статуса — ошибка у обоих, а не падение", () => {
    expect(parseCreateTaskForm({}, today)).toEqual({
      success: false,
      fieldErrors: { title: "Введите название", status: "Выберите статус из списка" },
    });
  });
});

describe("parseFormNumber", () => {
  it("пусто → null, запятая → точка, мусор → NaN", () => {
    expect(parseFormNumber("")).toBeNull();
    expect(parseFormNumber(undefined)).toBeNull();
    expect(parseFormNumber(" 0,3 ")).toBe(0.3);
    expect(parseFormNumber("12abc")).toBeNaN();
  });
});

describe("previewRiceScore: подсказка в форме", () => {
  const rice = { riceReach: "2000", riceImpact: "2", riceConfidence: "80", riceEffort: "1" };

  it("считает, когда заполнены все четыре поля", () => {
    expect(previewRiceScore(rice)).toBe(3200);
    expect(previewRiceScore({ ...rice, riceEffort: "0,5" })).toBe(6400);
  });

  it("пустое или неверное поле — null, а не число из ошибочных данных", () => {
    expect(previewRiceScore({ ...rice, riceEffort: "" })).toBeNull();
    expect(previewRiceScore({ ...rice, riceConfidence: "150" })).toBeNull();
    expect(previewRiceScore({ ...rice, riceImpact: "1.5" })).toBeNull();
  });
});

describe("parseCreateTaskForm: редактирование", () => {
  const past = "2026-11-20";

  it("прежний срок в прошлом можно оставить", () => {
    const result = parseCreateTaskForm({ ...valid, dueDate: past }, today, {
      currentDueDate: past,
    });
    expect(result.success).toBe(true);
  });

  it("новый срок в прошлом — ошибка, даже при редактировании", () => {
    const result = parseCreateTaskForm({ ...valid, dueDate: "2026-11-25" }, today, {
      currentDueDate: past,
    });
    expect(result).toEqual({
      success: false,
      fieldErrors: { dueDate: "Срок не может быть в прошлом" },
    });
  });

  it("при создании прошлый срок не разрешён", () => {
    expect(parseCreateTaskForm({ ...valid, dueDate: past }, today).success).toBe(false);
  });
});

describe("statusChangeSchema", () => {
  it("принимает статусы базы", () => {
    expect(statusChangeSchema.parse({ status: "review" })).toEqual({ status: "review" });
  });

  it.each(["overdue", "", "drop table"])("отклоняет «%s»", (status) => {
    expect(statusChangeSchema.safeParse({ status }).success).toBe(false);
  });
});

describe("toTaskFormValues", () => {
  it("числа с запятой, пустые поля — пустые строки, влияние как в списке", () => {
    expect(
      toTaskFormValues({
        title: "Задача",
        assigneeId: null,
        estimateHours: 12.5,
        dueDate: null,
        status: "in_progress",
        riceReach: 2000,
        riceImpact: 0.25,
        riceConfidence: 80,
        riceEffort: 0.5,
      }),
    ).toEqual({
      title: "Задача",
      assigneeId: "",
      estimateHours: "12,5",
      dueDate: "",
      status: "in_progress",
      riceReach: "2000",
      riceImpact: "0.25",
      riceConfidence: "80",
      riceEffort: "0,5",
    });
  });

  it("значения формы снова проходят проверку и дают те же данные", () => {
    const task = {
      title: "Задача",
      assigneeId: "a0000000-0000-4000-8000-000000000002",
      estimateHours: 8,
      dueDate: "2026-12-20",
      status: "todo" as const,
      riceReach: 100,
      riceImpact: 2,
      riceConfidence: 50,
      riceEffort: 1.5,
    };
    expect(parseCreateTaskForm(toTaskFormValues(task), today)).toEqual({
      success: true,
      data: task,
    });
  });
});
