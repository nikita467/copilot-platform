/**
 * Подставляет значения в текст из словаря: «Срок {date}» → «Срок 8 дек.».
 * Всё за один проход: если в названии задачи есть «{date}» или «$&», оно останется как есть.
 */
export function fillTemplate(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (placeholder, key: string) =>
    Object.hasOwn(values, key) ? String(values[key]) : placeholder,
  );
}
