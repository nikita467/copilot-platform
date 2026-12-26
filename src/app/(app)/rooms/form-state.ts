import type { RoomFieldErrors, RoomFormValues } from "@/modules/rooms/create-room-schema";

/** Ответ сервера форме «Новая комната». `values` — то, что человек ввёл: после ошибки оно не теряется. */
export type RoomFormState = {
  values: RoomFormValues;
  fieldErrors: RoomFieldErrors;
  /** Ошибка не у поля, а у формы целиком. */
  formError: string | null;
  /** Созданная комната: форму можно закрыть и сообщить об успехе. */
  saved: { id: string; title: string } | null;
};

export const initialRoomFormState = (values: RoomFormValues = {}): RoomFormState => ({
  values,
  fieldErrors: {},
  formError: null,
  saved: null,
});

/** Берёт из FormData только поля формы и только строки. Лишнее отбрасывается. */
export function readRoomForm(formData: FormData): RoomFormValues {
  const text = (name: string) => {
    const value = formData.get(name);
    return typeof value === "string" ? value : undefined;
  };
  return {
    title: text("title"),
    type: text("type"),
    participantIds: formData
      .getAll("participantIds")
      .filter((value): value is string => typeof value === "string"),
  };
}
