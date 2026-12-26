// Слово в нужной форме при числе. Язык пока один: русский.

const pluralRules = new Intl.PluralRules("ru");
const numberFormat = new Intl.NumberFormat("ru");

export type PluralForms = { one: string; few: string; many: string };

/** 1 задача, 2 задачи, 5 задач. Дробных чисел тут не бывает, поэтому «other» — как «many». */
export function countLabel(count: number, forms: PluralForms): string {
  const category = pluralRules.select(count);
  const form = category === "one" || category === "few" ? forms[category] : forms.many;
  return form.replace("{count}", numberFormat.format(count));
}
