import { FormField as BaseFormField, type FormFieldProps } from "@/components/shared/form-field";
import type { CreateTaskField } from "@/modules/tasks/create-task-schema";

export const fieldId = (name: CreateTaskField) => `new-task-${name}`;

/** Поле формы задачи: общее поле с id по имени. */
export function FormField(props: Omit<FormFieldProps<CreateTaskField>, "id">) {
  return <BaseFormField id={fieldId(props.name)} {...props} />;
}
