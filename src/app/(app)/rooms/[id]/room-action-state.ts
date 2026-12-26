import type { DecisionFieldErrors, DecisionFormValues } from "@/modules/rooms/room-input-schema";

/** Ответ сервера на кнопку в комнате: текст для role="status" и была ли это ошибка. */
export type RoomActionState = { message: string | null; isError: boolean };

export const INITIAL_ROOM_ACTION_STATE: RoomActionState = { message: null, isError: false };

/** Состояние формы решения: введённое остаётся на месте, если сервер вернул ошибку. */
export type DecisionFormState = {
  values: DecisionFormValues;
  fieldErrors: DecisionFieldErrors;
  formError: string | null;
  /** Ответ сервера: решение сохранено или не изменилось. null — ещё не сохраняли. */
  result: "saved" | "unchanged" | null;
};

export function initialDecisionFormState(values: DecisionFormValues = {}): DecisionFormState {
  return { values, fieldErrors: {}, formError: null, result: null };
}

/**
 * Форма карточки ретро. При ошибке текст остаётся на месте. version растёт после каждого
 * успешного ответа: форма по нему очищает поле или закрывает правку.
 */
export type RetroCardFormState = {
  text: string;
  message: string | null;
  isError: boolean;
  version: number;
};

export function initialRetroCardFormState(text = ""): RetroCardFormState {
  return { text, message: null, isError: false, version: 0 };
}

/** Значения формы решения как есть: проверяет их схема. */
export function readDecisionForm(formData: FormData): DecisionFormValues {
  const text = formData.get("text");
  const hours = formData.get("hours");
  return {
    text: typeof text === "string" ? text : undefined,
    hours: typeof hours === "string" ? hours : undefined,
  };
}
