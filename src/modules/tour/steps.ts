import { z } from "zod";

/**
 * Экскурсия «Покажи за 2 минуты» (ADR 0017): порядок шагов и адрес каждого.
 * Шаг хранится в адресе (?tour=board), поэтому работают «Назад» в браузере и обновление страницы.
 */
export const TOUR_STEPS = [
  "conversion",
  "board",
  "suggest",
  "confirm",
  "journal",
  "room",
  "knowledge",
  "report",
] as const;
export type TourStep = (typeof TOUR_STEPS)[number];

export const TOUR_PARAM = "tour";

/** Блоки страниц, которые экскурсия обводит рамкой. Сама рамка — в globals.css. */
export const TOUR_BLOCKS = [
  "conversion",
  "board",
  "workload",
  "journal",
  "agenda",
  "case",
  "download",
] as const;
export type TourBlock = (typeof TOUR_BLOCKS)[number];

export const STEP_BLOCKS: Record<TourStep, TourBlock> = {
  conversion: "conversion",
  board: "board",
  suggest: "workload",
  confirm: "workload",
  journal: "journal",
  room: "agenda",
  knowledge: "case",
  report: "download",
};

/** Метка на блоке страницы: `<section {...tourBlock("journal")}>`. */
export const tourBlock = (block: TourBlock) => ({ "data-tour": block });

/** Метка на том, что надо скрыть, пока экскурсия обводит `block`. Прячет CSS в globals.css. */
export const hiddenDuringTourBlock = (block: TourBlock) => ({ "data-tour-hidden": block });

/** Демо-записи, которые показывает экскурсия. null — запись удалили: шаг откроет список. */
export type TourTargets = {
  taskId: string | null;
  roomId: string | null;
  entryId: string | null;
};

const tourStepSchema = z.enum(TOUR_STEPS);

/** Адрес может набрать кто угодно: неизвестный шаг — null, экскурсии нет. */
export function parseTourStep(raw: string | null): TourStep | null {
  const result = tourStepSchema.safeParse(raw);
  return result.success ? result.data : null;
}

function getStepPath(step: TourStep, { taskId, roomId, entryId }: TourTargets): string {
  switch (step) {
    case "conversion":
      return "/dashboard";
    case "suggest":
    case "confirm":
      return "/team";
    case "board":
      return "/tasks?view=board";
    case "journal":
      return taskId === null ? "/tasks" : `/tasks/${taskId}`;
    case "room":
      return roomId === null ? "/rooms" : `/rooms/${roomId}`;
    case "knowledge":
      return entryId === null ? "/knowledge" : `/knowledge/${entryId}`;
    case "report":
      return "/dashboard/report";
  }
}

export function getTourHref(step: TourStep, targets: TourTargets): string {
  const path = getStepPath(step, targets);
  return `${path}${path.includes("?") ? "&" : "?"}${TOUR_PARAM}=${step}`;
}

/** Первый шаг не зависит от демо-записей: кнопке запуска они не нужны. */
export const TOUR_START_HREF = getTourHref(TOUR_STEPS[0], {
  taskId: null,
  roomId: null,
  entryId: null,
});
