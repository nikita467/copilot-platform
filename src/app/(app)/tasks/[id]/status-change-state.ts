/** Ответ сервера кнопкам смены статуса: текст для role="status" и была ли это ошибка. */
export type StatusChangeState = {
  message: string | null;
  isError: boolean;
};

export const INITIAL_STATUS_CHANGE_STATE: StatusChangeState = { message: null, isError: false };
