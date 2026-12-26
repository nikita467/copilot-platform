export type ChangeDirection = "up" | "down" | "flat";
export type ChangeTone = "good" | "bad" | "neutral";

export type ChangeSummary = {
  direction: ChangeDirection;
  tone: ChangeTone;
};

/**
 * Куда сдвинулась метрика и хорошо ли это.
 * `goodDirection` нужен потому, что рост не всегда к лучшему: например, рост просрочек — плохо.
 */
export function describeChange(change: number, goodDirection: "up" | "down" = "up"): ChangeSummary {
  if (change === 0) return { direction: "flat", tone: "neutral" };
  const direction = change > 0 ? "up" : "down";
  return { direction, tone: direction === goodDirection ? "good" : "bad" };
}
