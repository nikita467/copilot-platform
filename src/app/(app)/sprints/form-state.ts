import {
  SPRINT_FIELDS,
  type SprintFieldErrors,
  type SprintFormValues,
} from "@/modules/sprints/sprint-form-schema";

/** Ответ сервера форме спринта. `values` — то, что человек ввёл: после ошибки оно не теряется. */
export type SprintFormState = {
  values: SprintFormValues;
  fieldErrors: SprintFieldErrors;
  /** Ошибка не у поля, а у формы целиком. */
  formError: string | null;
  /** Сохранённый спринт: форму можно закрыть. */
  saved: { id: string } | null;
};

export const initialSprintFormState = (values: SprintFormValues = {}): SprintFormState => ({
  values,
  fieldErrors: {},
  formError: null,
  saved: null,
});

/** Берёт из FormData только поля формы и только строки. Лишнее отбрасывается. */
export function readSprintForm(formData: FormData): SprintFormValues {
  return Object.fromEntries(
    SPRINT_FIELDS.flatMap((field) => {
      const value = formData.get(field);
      return typeof value === "string" ? [[field, value]] : [];
    }),
  );
}

/** Ответ сервера на кнопку: текст для role="status" и была ли это ошибка. */
export type SprintActionState = { message: string | null; isError: boolean };

export const INITIAL_SPRINT_ACTION_STATE: SprintActionState = { message: null, isError: false };
