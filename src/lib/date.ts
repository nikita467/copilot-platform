/** Дата в виде YYYY-MM-DD по местному времени компьютера — так же хранит срок колонка date. */
export function toLocalIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Сдвигает дату YYYY-MM-DD на `days` дней (можно отрицательное). Не зависит от часового пояса. */
export function shiftIsoDate(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Сколько дней от одной даты YYYY-MM-DD до другой. Не зависит от часового пояса. */
export function daysBetween(from: string, to: string): number {
  const toUtc = (isoDate: string) => Date.parse(`${isoDate}T00:00:00Z`);
  return Math.round((toUtc(to) - toUtc(from)) / (24 * 60 * 60 * 1000));
}

/** Понедельник недели, в которую входит дата YYYY-MM-DD. */
export function getWeekStart(isoDate: string): string {
  const day = new Date(`${isoDate}T00:00:00Z`).getUTCDay();
  // У воскресенья номер 0, а неделя начинается с понедельника.
  return shiftIsoDate(isoDate, day === 0 ? -6 : 1 - day);
}
