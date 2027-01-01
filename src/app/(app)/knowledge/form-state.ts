import {
  ENTRY_FIELDS,
  type EntryFieldErrors,
  type EntryFormValues,
} from "@/modules/knowledge/entry-form-schema";
import type { LinkFieldErrors } from "@/modules/knowledge/link-form-schema";

/** Ответ сервера форме записи. `values` — то, что человек ввёл: после ошибки оно не теряется. */
export type EntryFormState = {
  values: EntryFormValues;
  fieldErrors: EntryFieldErrors;
  /** Ошибка не у поля, а у формы целиком. */
  formError: string | null;
  /** id сохранённой записи: форму можно закрыть. */
  savedId: string | null;
};

export const initialEntryFormState = (values: EntryFormValues): EntryFormState => ({
  values,
  fieldErrors: {},
  formError: null,
  savedId: null,
});

/** Берёт из FormData только поля формы и только строки. Лишнее отбрасывается. */
export function readEntryForm(formData: FormData): EntryFormValues {
  const values: EntryFormValues = {};
  for (const field of ENTRY_FIELDS) {
    const value = formData.get(field);
    if (typeof value === "string") values[field] = value;
  }
  return values;
}

/** Ответ сервера форме «Добавить связь». */
export type LinkFormState = {
  fieldErrors: LinkFieldErrors;
  formError: string | null;
  added: boolean;
};

export const INITIAL_LINK_FORM_STATE: LinkFormState = {
  fieldErrors: {},
  formError: null,
  added: false,
};

/** Ответ кнопкам «Проверено» и «Снять отметку». null — ещё не нажимали. */
export type ReviewState = { message: string; isError: boolean } | null;

/** Ответ кнопке «Убрать связь». error — null, если связь убрана. */
export type RemoveLinkState = { error: string | null };
