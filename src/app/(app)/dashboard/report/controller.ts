import { io } from "next/cache";

import { getCurrentUser } from "@/lib/current-member";
import { getWeeklyReport } from "@/modules/reports/service";
import type { WeeklyReport } from "@/modules/reports/types";

export async function loadWeeklyReport(): Promise<WeeklyReport> {
  // Читаем при каждом запросе: в заготовке страницы цифры устарели бы.
  await io();
  await getCurrentUser();
  return getWeeklyReport(new Date());
}
