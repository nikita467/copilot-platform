export type RiceInput = {
  /** Охват: сколько людей затронет задача за период. */
  reach: number | null;
  /** Влияние: 0.25, 0.5, 1, 2 или 3. */
  impact: number | null;
  /** Уверенность в процентах: 80 — это 80%. */
  confidence: number | null;
  /** Усилия в человеко-неделях. */
  effort: number | null;
};

/**
 * Оценка RICE = охват × влияние × уверенность ÷ усилия. Возвращает точное значение,
 * округляет экран. null — если задачу ещё не оценили полностью или усилия не больше нуля.
 */
export function calculateRiceScore({
  reach,
  impact,
  confidence,
  effort,
}: RiceInput): number | null {
  if (reach === null || impact === null || confidence === null || effort === null) return null;
  if (effort <= 0) return null;
  return (reach * impact * (confidence / 100)) / effort;
}
