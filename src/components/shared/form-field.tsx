import type { ReactNode } from "react";

import { Label } from "@/components/ui/label";

/** Свойства, которые обёртка передаёт самому полю ввода, чтобы связать его с подписью и ошибкой. */
export type FieldControlProps<Name extends string> = {
  id: string;
  name: Name;
  "aria-invalid": true | undefined;
  "aria-describedby": string | undefined;
  "aria-required": true | undefined;
};

export type FormFieldProps<Name extends string> = {
  id: string;
  name: Name;
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: (control: FieldControlProps<Name>) => ReactNode;
};

/**
 * Поле формы: подпись, само поле, подсказка и текст ошибки.
 * Скринридер, попав в поле, прочитает подпись, ошибку и подсказку (aria-describedby).
 */
export function FormField<Name extends string>({
  id,
  name,
  label,
  error,
  hint,
  required,
  children,
}: FormFieldProps<Name>) {
  const errorId = error ? `${id}-error` : undefined;
  const hintId = hint ? `${id}-hint` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(" ") || undefined;

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>
        {label}
        {/* Звёздочка только для глаз: скринридеру об обязательности скажет aria-required. */}
        {required && (
          <span aria-hidden className="text-destructive">
            *
          </span>
        )}
      </Label>
      {children({
        id,
        name,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": describedBy,
        "aria-required": required ? true : undefined,
      })}
      {hint && (
        <p id={hintId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
