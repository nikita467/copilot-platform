/** Ответ сервера форме имени. error — ошибка поля, message — итог сохранения. */
export type NameFormState = {
  error: string | null;
  message: string | null;
  isError: boolean;
};

export const INITIAL_NAME_FORM_STATE: NameFormState = {
  error: null,
  message: null,
  isError: false,
};
