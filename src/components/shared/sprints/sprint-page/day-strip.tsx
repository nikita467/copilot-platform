import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { daysBetween, shiftIsoDate } from "@/lib/date";
import { formatDueDate, formatWeekday } from "@/lib/format";
import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";

const t = messages.Sprints.sprint.days;

/** Больше дней сразу не показываем: длина спринта не ограничена. Остальные — по «Раньше» и «Позже». */
const DAYS_PER_PAGE = 14;

type DayStripProps = {
  startDate: string;
  endDate: string;
  selected: string;
  today: string;
  hrefFor: (day: string) => string;
};

/** Лента дней спринта. Дни — ссылки: выбранный день живёт в адресе, его можно отправить. */
export function DayStrip({ startDate, endDate, selected, today, hrefFor }: DayStripProps) {
  const page = Math.floor(daysBetween(startDate, selected) / DAYS_PER_PAGE);
  const first = shiftIsoDate(startDate, page * DAYS_PER_PAGE);
  const next = shiftIsoDate(first, DAYS_PER_PAGE);
  const days = Array.from({ length: DAYS_PER_PAGE }, (_, index) =>
    shiftIsoDate(first, index),
  ).filter((day) => day <= endDate);
  const jump = buttonVariants({ variant: "ghost", size: "sm" });

  return (
    <nav aria-label={t.strip} className="flex flex-col gap-2">
      <ul className="grid grid-cols-4 gap-2 sm:grid-cols-7">
        {days.map((day) => {
          const active = day === selected;
          return (
            <li key={day}>
              <Link
                href={hrefFor(day)}
                scroll={false}
                aria-current={active ? "true" : undefined}
                className={cn(
                  buttonVariants({ variant: active ? "secondary" : "outline" }),
                  "h-16 w-full flex-col gap-0 px-1",
                )}
              >
                <span className="text-xs">{day === today ? t.today : formatWeekday(day)}</span>{" "}
                <span className="font-semibold">{formatDueDate(day)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
      {(page > 0 || next <= endDate) && (
        <div className="flex justify-between gap-2">
          {page > 0 && (
            <Link href={hrefFor(shiftIsoDate(first, -1))} scroll={false} className={jump}>
              <ChevronLeftIcon aria-hidden data-icon="inline-start" />
              {t.earlier}
            </Link>
          )}
          {next <= endDate && (
            <Link href={hrefFor(next)} scroll={false} className={cn(jump, "ml-auto")}>
              {t.later}
              <ChevronRightIcon aria-hidden data-icon="inline-end" />
            </Link>
          )}
        </div>
      )}
    </nav>
  );
}
