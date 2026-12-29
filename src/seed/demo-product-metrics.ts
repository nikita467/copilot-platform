import { daysBetween, getWeekStart, shiftIsoDate, toLocalIsoDate } from "@/lib/date";
import { getMonthStart } from "@/modules/metrics/period";
import type { NewProductDailyStats, NewProductMonthlyAudience } from "@/modules/metrics/schema";
import { METRIC_PRODUCTS, type MetricProduct } from "@/modules/metrics/types";

/*
 * Выдуманные метрики «Кварты» за два года (ADR 0019). Считаются по формулам, случайных чисел нет:
 * один и тот же момент запуска всегда даёт одни и те же строки.
 */

/** Размах колебаний: быстрых, по дням, и медленных, по неделям. */
type Swing = { daily: number; weekly: number };

type ProductProfile = {
  /** Открытий экрана в обычный день сейчас. */
  opened: number;
  /** Доля от обычного дня, с понедельника по воскресенье. */
  weekdays: number[];
  /** Конверсия в процентах: обычная и в последние две недели (прошлую и текущую). */
  conversion: number;
  recentConversion: number;
  failedShare: number;
  averageAmount: number;
  /** Доля успешных операций, попавших в свою метрику продукта. */
  ownMetricShare: number;
  /** На сколько своя метрика колеблется в обе стороны: по дням и по неделям. */
  ownMetricSwing: Swing;
  openingsPerPerson: number;
};

const PROFILES: Record<MetricProduct, ProductProfile> = {
  payments: {
    opened: 12_000,
    weekdays: [0.95, 0.95, 1, 1.05, 1.2, 1.1, 0.85],
    conversion: 62,
    // Падение, на котором построено всё демо: люди открывают экран, но не отправляют платёж.
    recentConversion: 51,
    failedShare: 0.04,
    averageAmount: 1850,
    ownMetricShare: 0.012,
    ownMetricSwing: { daily: 0.0005, weekly: 0.0012 },
    openingsPerPerson: 8,
  },
  transfers: {
    opened: 7000,
    weekdays: [1, 0.95, 0.95, 1, 1.15, 1, 0.9],
    conversion: 78,
    recentConversion: 78,
    failedShare: 0.03,
    averageAmount: 4300,
    ownMetricShare: 0.94,
    ownMetricSwing: { daily: 0.005, weekly: 0.007 },
    openingsPerPerson: 5,
  },
};

/** Небольшие отклонения от обычного дня, чтобы линия не была ровной. В сумме ноль. */
const WAVE = [0, 1, -1, 0.5, -0.5, 1, -1];

/**
 * Медленные отклонения, по одному на неделю. Быстрые за семь дней гасят друг друга, и без медленных
 * все недели были бы одинаковыми. Девять недель не делят месяц и квартал нацело. В сумме ноль.
 */
const SLOW_WAVE = [0.5, 1, 0.3, -0.4, -1, -0.6, 0.2, 0.7, -0.7];

const FAILED_SWING: Swing = { daily: 0.002, weekly: 0.003 };
const AMOUNT_SWING: Swing = { daily: 0.02, weekly: 0.015 };

/** Сдвиги по кругу, чтобы метрики не росли и не падали все разом. */
const SHIFTS = { failed: 0, amount: 4, own: 2 } as const;
const PRODUCT_SHIFTS: Record<MetricProduct, number> = { payments: 0, transfers: 3 };

/** Отклонение метрики в этот день: быстрое колебание плюс медленное. */
function getDeviation(swing: Swing, daysAgo: number, weeksAgo: number, shift: number): number {
  return (
    swing.daily * WAVE[(daysAgo + shift) % WAVE.length] +
    swing.weekly * SLOW_WAVE[(weeksAgo + shift) % SLOW_WAVE.length]
  );
}

const FULL_MONTHS = 24;
/** Больше, чем дней в 25 месяцах: id прошлого запуска удаляются, даже если тогда дней было больше. */
const MAX_DAYS = 800;

const DAY_ID_PREFIX = { payments: "e2000000", transfers: "e3000000" } as const;
const MONTH_ID_PREFIX = { payments: "e4000000", transfers: "e5000000" } as const;

const toId = (prefix: string, n: number) =>
  `${prefix}-0000-4000-8000-${String(n).padStart(12, "0")}`;

const idsUpTo = (prefixes: Record<MetricProduct, string>, count: number) =>
  METRIC_PRODUCTS.flatMap((product) =>
    Array.from({ length: count }, (_, n) => toId(prefixes[product], n)),
  );

/** Все id, которые seed мог вставить в прошлый раз. */
export const DEMO_METRIC_DAY_IDS = idsUpTo(DAY_ID_PREFIX, MAX_DAYS);
export const DEMO_METRIC_MONTH_IDS = idsUpTo(MONTH_ID_PREFIX, FULL_MONTHS + 1);

/** Конверсия недели в целых процентах: за два года понемногу выросла на 4 пункта. */
function getWeekConversion(profile: ProductProfile, weeksAgo: number): number {
  if (weeksAgo <= 1) return profile.recentConversion;
  return profile.conversion - Math.min(4, Math.max(0, Math.ceil((weeksAgo - 12) / 24)));
}

type DayFunnel = { opened: number; succeeded: number };

/**
 * Семь дней недели. Открытия кратны ста, а воскресенье добирает разницу от колебаний,
 * поэтому конверсия полной недели — ровно целое число процентов.
 */
function buildWeek(profile: ProductProfile, weeksAgo: number): DayFunnel[] {
  const conversion = getWeekConversion(profile, weeksAgo);
  const growth = 1 - weeksAgo * 0.003;
  const opened = profile.weekdays.map(
    (share) => Math.round((profile.opened * share * growth) / 100) * 100,
  );
  const succeeded = opened
    .slice(0, -1)
    .map((count, weekday) =>
      Math.round((count * (conversion + WAVE[(weeksAgo * 3 + weekday) % WAVE.length])) / 100),
    );
  const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
  const sunday = (sum(opened) * conversion) / 100 - sum(succeeded);
  return opened.map((count, weekday) => ({
    opened: count,
    succeeded: succeeded[weekday] ?? sunday,
  }));
}

function buildDay(
  product: MetricProduct,
  day: string,
  today: string,
  todayShare: number,
): NewProductDailyStats {
  const profile = PROFILES[product];
  const weekStart = getWeekStart(day);
  const weeksAgo = daysBetween(weekStart, getWeekStart(today)) / 7;
  const full = buildWeek(profile, weeksAgo)[daysBetween(weekStart, day)];
  // Сегодняшний день ещё идёт: в нём только доля обычных цифр.
  const share = day === today ? todayShare : 1;
  const openedCount = Math.round(full.opened * share);
  const succeededCount = Math.round(full.succeeded * share);
  const daysAgo = daysBetween(day, today);
  const deviation = (swing: Swing, metric: keyof typeof SHIFTS) =>
    getDeviation(swing, daysAgo, weeksAgo, SHIFTS[metric] + PRODUCT_SHIFTS[product]);
  const failedShare = profile.failedShare + deviation(FAILED_SWING, "failed");
  const averageAmount = profile.averageAmount * (1 + deviation(AMOUNT_SWING, "amount"));
  const own = Math.round(
    succeededCount * (profile.ownMetricShare + deviation(profile.ownMetricSwing, "own")),
  );
  return {
    id: toId(DAY_ID_PREFIX[product], daysAgo),
    product,
    day,
    openedCount,
    submittedCount: Math.round(succeededCount / (1 - failedShare)),
    succeededCount,
    amountRub: Math.round(succeededCount * averageAmount),
    refundedCount: product === "payments" ? own : null,
    fastCreditedCount: product === "transfers" ? own : null,
  };
}

function buildAudience(
  product: MetricProduct,
  days: NewProductDailyStats[],
  today: string,
): NewProductMonthlyAudience[] {
  return Array.from({ length: FULL_MONTHS + 1 }, (_, monthsAgo) => {
    const monthStart = getMonthStart(today, monthsAgo);
    const opened = days
      .filter(({ day }) => day.slice(0, 7) === monthStart.slice(0, 7))
      .reduce((total, day) => total + day.openedCount, 0);
    const perPerson = PROFILES[product].openingsPerPerson + WAVE[monthsAgo % WAVE.length] * 0.2;
    return {
      id: toId(MONTH_ID_PREFIX[product], monthsAgo),
      product,
      monthStart,
      activePeople: Math.round(opened / perPerson),
    };
  });
}

/** Строки метрик: 24 полных месяца и текущий по `now` включительно. */
export function buildProductMetricRows(now: Date): {
  days: NewProductDailyStats[];
  audience: NewProductMonthlyAudience[];
} {
  const today = toLocalIsoDate(now);
  const todayShare = (now.getHours() * 60 + now.getMinutes()) / (24 * 60);
  const start = getMonthStart(today, FULL_MONTHS);
  const dates = Array.from({ length: daysBetween(start, today) + 1 }, (_, index) =>
    shiftIsoDate(start, index),
  );
  const byProduct = METRIC_PRODUCTS.map((product) => {
    const days = dates.map((day) => buildDay(product, day, today, todayShare));
    return { days, audience: buildAudience(product, days, today) };
  });
  return {
    days: byProduct.flatMap(({ days }) => days),
    audience: byProduct.flatMap(({ audience }) => audience),
  };
}
