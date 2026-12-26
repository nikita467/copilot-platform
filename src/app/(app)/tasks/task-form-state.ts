import {
  CREATE_TASK_FIELDS,
  type CreateTaskFormValues,
  type FieldErrors,
} from "@/modules/tasks/create-task-schema";

/**
 * Ответ сервера форме задачи (создание и редактирование).
 * `values` — то, что человек ввёл: после ошибки форма показывает это снова, а не пустые поля.
 * При создании успешного ответа нет: сервер переводит на /tasks. При редактировании — `saved`.
 */
export type TaskFormState = {
  fieldErrors: FieldErrors;
  values: CreateTaskFormValues;
  /** Ошибка не у поля, а у формы целиком: например, база недоступна или нечего сохранять. */
  formError: string | null;
  /** Изменения сохранены: форму можно закрыть. */
  saved: boolean;
};

export const INITIAL_CREATE_TASK_STATE: TaskFormState = {
  fieldErrors: {},
  values: { status: "todo" },
  formError: null,
  saved: false,
};

/** Стартовое состояние формы со значениями: например, текущими полями задачи. */
export function initialTaskFormState(values: CreateTaskFormValues): TaskFormState {
  return { ...INITIAL_CREATE_TASK_STATE, values };
}

/** Берёт из FormData только поля формы и только строки. Лишнее отбрасывается. */
export function readTaskForm(formData: FormData): CreateTaskFormValues {
  const values: CreateTaskFormValues = {};
  for (const field of CREATE_TASK_FIELDS) {
    const value = formData.get(field);
    if (typeof value === "string") values[field] = value;
  }
  return values;
}
