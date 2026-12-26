import { describe, expect, it } from "vitest";

import { buildTrend, detectDrop } from "@/modules/metrics/detect-drop";

const WEEKS = ["2026-11-16", "2026-11-23", "2026-11-30", "2026-12-07"];

/** Значения по неделям, от старой к новой; последнее — на последней неделе. */
function detect(...values: number[]) {
  const weeks = WEEKS.slice(-values.length);
  const points = values.map((value, index) => ({ value, weekStart: weeks[index] }));
  return detectDrop(buildTrend(points.reverse()));
}

describe("правило падения: больше 5 п. п. за неделю", () => {
  it("62% три недели, потом 51% — падение на 11", () => {
    expect(detect(62, 62, 62, 51)).toEqual({
      from: 62,
      to: 51,
      points: 11,
      weekStart: "2026-12-07",
    });
  });

  it("без изменений и рост — не падение", () => {
    expect(detect(62, 62)).toBeNull();
    expect(detect(51, 62)).toBeNull();
  });

  it("граница: ровно 5 — нет, 5,1 — да", () => {
    expect(detect(62, 57)).toBeNull();
    expect(detect(62, 56.9)).toMatchObject({ points: 5.1 });
    // В двоичных дробях 50,1 − 45,1 чуть больше пяти: без округления было бы ложное падение.
    expect(detect(50.1, 45.1)).toBeNull();
  });

  it("падение было раньше, а не на последней неделе — уже не сообщаем", () => {
    expect(detect(62, 51, 51)).toBeNull();
  });

  it("одна неделя или совсем нет данных — сравнивать не с чем", () => {
    expect(detect(51)).toBeNull();
    expect(detectDrop(buildTrend([]))).toBeNull();
  });

  it("неделя пропущена — это не изменение за неделю", () => {
    const trend = buildTrend([
      { value: 51, weekStart: "2026-12-07" },
      { value: 62, weekStart: "2026-11-23" },
    ]);
    expect(trend).toMatchObject({ latest: { value: 51 }, previous: null, change: null });
    expect(detectDrop(trend)).toBeNull();
  });
});
