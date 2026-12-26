// Ограничения полей задачи. Файл нарочно без импортов базы: его используют и schema.ts
// (CHECK-ограничения в базе), и форма в браузере — так правила не разойдутся.

export const TASK_TITLE_MAX_LENGTH = 200;

/** Допустимые значения «влияния» в RICE: от минимального до огромного. */
export const RICE_IMPACT_VALUES = [0.25, 0.5, 1, 2, 3] as const;
export type RiceImpact = (typeof RICE_IMPACT_VALUES)[number];

/** Уверенность в RICE — проценты. */
export const RICE_CONFIDENCE_MAX = 100;

/** Разумный потолок оценки в часах для формы. В базе запас больше: numeric(6, 1). */
export const ESTIMATE_HOURS_MAX = 1000;

/** Потолок усилий RICE в человеко-неделях для формы. */
export const RICE_EFFORT_MAX = 1000;

/** Потолок охвата RICE: целое число в колонке integer. */
export const RICE_REACH_MAX = 1_000_000_000;
