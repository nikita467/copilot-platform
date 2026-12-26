"use client";

import { type RefObject, useEffect, useRef } from "react";

import { MAIN_CONTENT_ID } from "@/components/shared/app-shell/skip-link";
import { STEP_BLOCKS, type TourStep } from "@/modules/tour/steps";

export const START_TOUR_ID = "start-tour";

/** Прошлую страницу Next.js оставляет в разметке скрытой: её блоки не подходят. */
const isVisible = (element: Element) => element.getClientRects().length > 0;

function findVisible(selector: string): HTMLElement | undefined {
  return [...document.querySelectorAll<HTMLElement>(selector)].find(isVisible);
}

/** Прокручивает к блоку шага. Блок может появиться позже: сначала на его месте скелетон. */
function scrollToBlock(step: TourStep): () => void {
  const selector = `[data-tour="${STEP_BLOCKS[step]}"]`;
  const scroll = () => {
    const block = findVisible(selector);
    block?.scrollIntoView({ block: "start" });
    return block !== undefined;
  };
  if (scroll()) return () => {};

  window.scrollTo({ top: 0 });
  const observer = new MutationObserver(() => {
    if (scroll()) observer.disconnect();
  });
  observer.observe(document.body, { childList: true, subtree: true, attributes: true });
  return () => observer.disconnect();
}

/** Новый шаг — фокус на его заголовок и прокрутка к блоку. Экскурсия закрылась — фокус обратно. */
export function useTourFocus(
  step: TourStep | null,
  cardRef: RefObject<HTMLElement | null>,
  headingRef: RefObject<HTMLElement | null>,
): void {
  const previous = useRef<TourStep | null>(null);

  useEffect(() => {
    const wasOpen = previous.current !== null;
    previous.current = step;
    if (step === null) {
      // Ушли через меню — фокус уже на ссылке меню, его не трогаем.
      if (wasOpen && document.activeElement === document.body) {
        const target = findVisible(`#${START_TOUR_ID}`) ?? findVisible(`#${MAIN_CONTENT_ID}`);
        target?.focus({ preventScroll: true });
      }
      return;
    }

    // Карточка лежит поверх низа страницы: с этим отступом фокус по Tab не окажется под ней.
    const root = document.documentElement;
    root.style.scrollPaddingBottom = `${cardRef.current?.offsetHeight ?? 0}px`;
    headingRef.current?.focus({ preventScroll: true });
    const stopWaiting = scrollToBlock(step);
    return () => {
      stopWaiting();
      root.style.scrollPaddingBottom = "";
    };
  }, [step, cardRef, headingRef]);
}
