import { FormField } from "@/components/shared/form-field";
import { Textarea } from "@/components/ui/textarea";
import messages from "@/messages/ru.json";
import type {
  EntryField,
  EntryFieldErrors,
  EntryFormValues,
} from "@/modules/knowledge/entry-form-schema";
import {
  CASE_FIELD_MAX_LENGTH,
  CASE_FIELDS,
  CASE_TYPE,
  ENTRY_BODY_MAX_LENGTH,
  type KnowledgeEntryType,
} from "@/modules/knowledge/types";

const t = messages.Knowledge;

type EntryContentFieldsProps = {
  type: KnowledgeEntryType;
  values: EntryFormValues;
  errors: EntryFieldErrors;
  fieldId: (name: EntryField) => string;
};

/**
 * Содержание записи: текст или поля разбора. Второй набор скрыт, но остаётся в форме: если
 * переключить тип и вернуться, введённое не пропадёт. Лишние поля отбросит проверка формы.
 */
export function EntryContentFields({ type, values, errors, fieldId }: EntryContentFieldsProps) {
  const isCase = type === CASE_TYPE;
  return (
    <>
      <div hidden={isCase}>
        <FormField
          id={fieldId("body")}
          name="body"
          label={t.form.fields.body}
          error={errors.body}
          required
        >
          {(control) => (
            <Textarea
              {...control}
              rows={12}
              maxLength={ENTRY_BODY_MAX_LENGTH}
              defaultValue={values.body ?? ""}
            />
          )}
        </FormField>
      </div>
      <div hidden={!isCase} className="flex flex-col gap-4">
        {CASE_FIELDS.map((field) => (
          <FormField
            key={field}
            id={fieldId(field)}
            name={field}
            label={t.case.fields[field]}
            error={errors[field]}
            hint={field === "problem" ? undefined : t.form.optionalHint}
            required={field === "problem"}
          >
            {(control) => (
              <Textarea
                {...control}
                rows={4}
                maxLength={CASE_FIELD_MAX_LENGTH}
                defaultValue={values[field] ?? ""}
              />
            )}
          </FormField>
        ))}
      </div>
    </>
  );
}
