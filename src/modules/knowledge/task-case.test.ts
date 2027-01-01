import { expect, it } from "vitest";

import { parseEntryForm } from "@/modules/knowledge/entry-form-schema";
import { toTaskCaseDraft } from "@/modules/knowledge/task-case";

it("заполнены название и «Что сделали», без проблемы форма не сохранится", () => {
  const draft = toTaskCaseDraft("Обновить подсказки");
  expect(draft).toEqual({
    title: "Разбор: Обновить подсказки",
    type: "case",
    actions: "Закрыли задачу «Обновить подсказки».",
  });
  expect(parseEntryForm(draft)).toMatchObject({
    success: false,
    fieldErrors: { problem: expect.any(String) },
  });
});

it("самое длинное название задачи проходит проверку формы", () => {
  const draft = toTaskCaseDraft("я".repeat(200));
  expect(parseEntryForm({ ...draft, problem: "Проблема" }).success).toBe(true);
});
