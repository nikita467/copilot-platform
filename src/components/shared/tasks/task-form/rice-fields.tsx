import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { formatRice } from "@/lib/format";
import messages from "@/messages/ru.json";
import type { CreateTaskFormValues, FieldErrors } from "@/modules/tasks/create-task-schema";
import { RICE_IMPACT_VALUES } from "@/modules/tasks/task-limits";

import { FormField } from "./form-field";

const t = messages.TaskForm;

type ImpactKey = keyof typeof t.impactOptions;

type RiceFieldsProps = {
  values: CreateTaskFormValues;
  errors: FieldErrors;
  /** Посчитанная оценка или null, если заполнено не всё. */
  score: number | null;
};

/** Четыре поля RICE и итоговая оценка, которая пересчитывается при вводе. */
export function RiceFields({ values, errors, score }: RiceFieldsProps) {
  return (
    <fieldset className="flex flex-col gap-4 rounded-lg border border-border p-4">
      <legend className="px-1 text-sm font-semibold">{t.riceSection}</legend>

      <FormField
        name="riceReach"
        label={t.fields.riceReach}
        hint={t.hints.riceReach}
        error={errors.riceReach}
      >
        {(control) => (
          <Input {...control} inputMode="numeric" defaultValue={values.riceReach ?? ""} />
        )}
      </FormField>

      <FormField name="riceImpact" label={t.fields.riceImpact} error={errors.riceImpact}>
        {(control) => (
          <NativeSelect {...control} className="w-full" defaultValue={values.riceImpact ?? ""}>
            <NativeSelectOption value="">{t.noImpact}</NativeSelectOption>
            {RICE_IMPACT_VALUES.map((impact) => (
              <NativeSelectOption key={impact} value={String(impact)}>
                {t.impactOptions[String(impact) as ImpactKey]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        )}
      </FormField>

      <FormField
        name="riceConfidence"
        label={t.fields.riceConfidence}
        hint={t.hints.riceConfidence}
        error={errors.riceConfidence}
      >
        {(control) => (
          <Input {...control} inputMode="numeric" defaultValue={values.riceConfidence ?? ""} />
        )}
      </FormField>

      <FormField
        name="riceEffort"
        label={t.fields.riceEffort}
        hint={t.hints.riceEffort}
        error={errors.riceEffort}
      >
        {(control) => (
          <Input {...control} inputMode="decimal" defaultValue={values.riceEffort ?? ""} />
        )}
      </FormField>

      {/* aria-live: скринридер прочитает новую оценку, когда человек допишет число.
          Цвет обычный, не приглушённый: серый текст на сером фоне не дотягивает до 4.5:1. */}
      <p aria-live="polite" className="rounded-lg bg-muted px-3 py-2 text-sm text-foreground">
        {score === null ? (
          t.riceIncomplete
        ) : (
          <span className="font-semibold">{t.riceScore.replace("{score}", formatRice(score))}</span>
        )}
      </p>
    </fieldset>
  );
}
