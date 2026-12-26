/** Ответ сервера форме участника. hoursError — ошибка поля, message — итог сохранения. */
export type MemberFormState = {
  hoursError: string | null;
  message: string | null;
  isError: boolean;
};

export const INITIAL_MEMBER_FORM_STATE: MemberFormState = {
  hoursError: null,
  message: null,
  isError: false,
};
