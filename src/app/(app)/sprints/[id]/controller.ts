import { io } from "next/cache";
import { notFound } from "next/navigation";
import { cache } from "react";

import { currentUserCan, getCurrentUser } from "@/lib/current-member";
import { toLocalIsoDate } from "@/lib/date";
import {
  getSprintBurndownView,
  getSprintCandidates,
  getSprintDayView,
  getSprintView,
} from "@/modules/sprints/service";
import { parseSprintEntityId } from "@/modules/sprints/sprint-form-schema";
import type {
  SprintBurndown,
  SprintCandidate,
  SprintDay,
  SprintView,
} from "@/modules/sprints/types";

export type SprintPageData = {
  sprint: SprintView;
  /** Какие кнопки показать. В закрытом спринте — никаких. Само действие проверяет сервис. */
  can: { manage: boolean; plan: boolean };
  /** Что можно добавить. Кто не добавляет, тому не нужно: пусто. */
  candidates: SprintCandidate[];
};

/**
 * Контроллер страницы спринта: проверяет id из адреса и зовёт сервис. В базу не ходит.
 * Неверный id или спринта нет — страница «Спринт не найден» (404).
 * cache: заголовок вкладки и сама страница берут одни и те же данные за один запрос.
 */
export const loadSprintPage = cache(async (rawId: string): Promise<SprintPageData> => {
  const id = parseSprintEntityId(rawId);
  if (id === null) notFound();
  await getCurrentUser();

  await io();
  const today = toLocalIsoDate(new Date());
  const sprint = await getSprintView(id, today);
  if (sprint === null) notFound();

  const open = sprint.state !== "closed";
  const can = {
    manage: open && (await currentUserCan("sprints.manage")),
    plan: open && (await currentUserCan("sprints.plan")),
  };
  return { sprint, can, candidates: can.plan ? await getSprintCandidates(today) : [] };
});

export type SprintDayData = { day: SprintDay; today: string };

/** Вкладка «По дням». `day` уже проверен; дня нет в спринте — сервис возьмёт подходящий. */
export async function loadSprintDay(sprintId: string, day: string | null): Promise<SprintDayData> {
  await getCurrentUser();
  await io();
  const today = toLocalIsoDate(new Date());
  const view = await getSprintDayView(sprintId, day, today);
  if (view === null) notFound();
  return { day: view, today };
}

/** Вкладка «Остаток часов». */
export async function loadSprintBurndown(sprintId: string): Promise<SprintBurndown> {
  await getCurrentUser();
  await io();
  const burndown = await getSprintBurndownView(sprintId, toLocalIsoDate(new Date()));
  if (burndown === null) notFound();
  return burndown;
}
