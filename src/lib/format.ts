import { fillTemplate } from "@/lib/fill-template";
import messages from "@/messages/ru.json";

// Числа и даты для экрана — только через Intl. Язык пока один: русский.

const LOCALE = "ru";

/** Показывается вместо пустого значения. */
export const EMPTY_VALUE = "—";

const hoursFormat = new Intl.NumberFormat(LOCALE, {
  style: "unit",
  unit: "hour",
  unitDisplay: "short",
  maximumFractionDigits: 1,
});

const riceFormat = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 });

// Дату YYYY-MM-DD читаем и показываем в UTC: иначе в часовом поясе западнее Гринвича она съедет на день назад.
const dueDateFormat = new Intl.DateTimeFormat(LOCALE, {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

/** 12 → «12 ч». */
export function formatHours(hours: number | null): string {
  return hours === null ? EMPTY_VALUE : hoursFormat.format(hours);
}

/** 8533.33 → «8 533». */
export function formatRice(score: number | null): string {
  return score === null ? EMPTY_VALUE : riceFormat.format(score);
}

/** «2026-12-08» → «8 дек.». */
export function formatDueDate(isoDate: string | null): string {
  return isoDate === null ? EMPTY_VALUE : dueDateFormat.format(new Date(`${isoDate}T00:00:00Z`));
}

const weekdayFormat = new Intl.DateTimeFormat(LOCALE, { weekday: "short", timeZone: "UTC" });
const fullDayFormat = new Intl.DateTimeFormat(LOCALE, {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});

/** «2026-12-29» → «вт». */
export function formatWeekday(isoDate: string): string {
  return weekdayFormat.format(new Date(`${isoDate}T00:00:00Z`));
}

/** «2026-12-29» → «вторник, 29 декабря». */
export function formatFullDay(isoDate: string): string {
  return fullDayFormat.format(new Date(`${isoDate}T00:00:00Z`));
}

const dateTimeFormat = new Intl.DateTimeFormat(LOCALE, {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

/** Время события → «5 дек., 14:30». Часовой пояс — того, кто рисует страницу. */
export function formatDateTime(date: Date): string {
  return dateTimeFormat.format(date);
}

const timeFormat = new Intl.DateTimeFormat(LOCALE, { hour: "2-digit", minute: "2-digit" });

/** Только время → «14:30». Часовой пояс — того, кто рисует страницу. */
export function formatTime(date: Date): string {
  return timeFormat.format(date);
}

const plainNumberFormat = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 2 });
const percentFormat = new Intl.NumberFormat(LOCALE, { style: "percent", maximumFractionDigits: 0 });
const weeksFormat = new Intl.NumberFormat(LOCALE, {
  style: "unit",
  unit: "week",
  unitDisplay: "short",
  maximumFractionDigits: 1,
});

/** 2000 → «2 000», 0.25 → «0,25». */
export function formatNumber(value: number | null): string {
  return value === null ? EMPTY_VALUE : plainNumberFormat.format(value);
}

/** Уверенность RICE в процентах: 80 → «80 %». */
export function formatPercent(value: number | null): string {
  return value === null ? EMPTY_VALUE : percentFormat.format(value / 100);
}

/** Усилия RICE в человеко-неделях: 0.5 → «0,5 нед.». */
export function formatWeeks(value: number | null): string {
  return value === null ? EMPTY_VALUE : weeksFormat.format(value);
}

const daysFormat = new Intl.NumberFormat(LOCALE, {
  style: "unit",
  unit: "day",
  unitDisplay: "long",
  maximumFractionDigits: 1,
});

/** 4.5 → «4,5 дня». */
export function formatDays(days: number): string {
  return daysFormat.format(days);
}

const pointsFormat = new Intl.NumberFormat(LOCALE, {
  maximumFractionDigits: 1,
  signDisplay: "exceptZero",
});

/** Изменение в процентных пунктах: −11 → «−11 п. п.». */
export function formatPoints(change: number): string {
  // Настоящий минус вместо дефиса: так он заметнее рядом с числом.
  const text = pointsFormat.format(change).replace("-", "−");
  return fillTemplate(messages.StatCard.pointsShort, { change: text });
}

const roubles = { style: "currency", currency: "RUB" } as const;
const roublesFormat = new Intl.NumberFormat(LOCALE, { ...roubles, maximumFractionDigits: 0 });
const compactRoublesFormat = new Intl.NumberFormat(LOCALE, {
  ...roubles,
  notation: "compact",
  maximumFractionDigits: 1,
});

/** 1850.4 → «1 850 ₽». */
export function formatRoubles(value: number | null): string {
  return value === null ? EMPTY_VALUE : roublesFormat.format(value);
}

/** 78412345 → «78,4 млн ₽». */
export function formatRoublesCompact(value: number | null): string {
  return value === null ? EMPTY_VALUE : compactRoublesFormat.format(value);
}

const dayRangeFormat = new Intl.DateTimeFormat(LOCALE, {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const monthRangeFormat = new Intl.DateTimeFormat(LOCALE, {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

const formatRange = (format: Intl.DateTimeFormat, from: string, to: string) =>
  format.formatRange(new Date(`${from}T00:00:00Z`), new Date(`${to}T00:00:00Z`));

/** «2026-12-22», «2026-12-28» → «22–28 дек. 2026 г.». */
export function formatDayRange(from: string, to: string): string {
  return formatRange(dayRangeFormat, from, to);
}

/** «2026-09-01», «2026-11-30» → «сентябрь – ноябрь 2026 г.». */
export function formatMonthRange(from: string, to: string): string {
  return formatRange(monthRangeFormat, from, to);
}
