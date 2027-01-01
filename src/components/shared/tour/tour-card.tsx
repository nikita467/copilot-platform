"use client";

import { ArrowLeftIcon, ArrowRightIcon, CheckIcon } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { type KeyboardEvent, useRef, useTransition } from "react";

import { TourExample } from "@/components/shared/tour/tour-example";
import { useTourFocus } from "@/components/shared/tour/use-tour-focus";
import { Button } from "@/components/ui/button";
import { fillTemplate } from "@/lib/fill-template";
import messages from "@/messages/ru.json";
import {
  getTourHref,
  parseTourStep,
  STEP_BLOCKS,
  TOUR_PARAM,
  TOUR_STEPS,
  type TourStep,
  type TourTargets,
} from "@/modules/tour/steps";

const t = messages.Tour;

const TITLE_ID = "tour-title";
const TEXT_ID = "tour-text";

/** Убирает шаг из адреса. replaceState не перезагружает страницу, а useSearchParams его видит. */
function leaveTour(): void {
  const url = new URL(window.location.href);
  url.searchParams.delete(TOUR_PARAM);
  window.history.replaceState(null, "", url);
}

/** Демо-запись удалили — открыт список, и текст шага другой. */
function getText(step: TourStep, { taskId, roomId, entryId }: TourTargets): string {
  if (step === "journal" && taskId === null) return t.fallback.journal;
  if (step === "room" && roomId === null) return t.fallback.room;
  if (step === "knowledge" && entryId === null) return t.fallback.knowledge;
  return t.steps[step].text;
}

/**
 * Карточка экскурсии. Не окно: страница под ней работает, фокус не заперт.
 * Ничего не сохраняет: только открывает страницы.
 */
export function TourCard({ targets }: { targets: TourTargets }) {
  const router = useRouter();
  const step = parseTourStep(useSearchParams().get(TOUR_PARAM));
  const [pending, startTransition] = useTransition();
  const cardRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  useTourFocus(step, cardRef, headingRef);

  if (step === null) return null;
  const index = TOUR_STEPS.indexOf(step);
  const isLast = index === TOUR_STEPS.length - 1;

  function goTo(nextIndex: number) {
    // Двойное нажатие не должно дважды записать шаг в историю браузера.
    if (pending) return;
    startTransition(() =>
      router.push(getTourHref(TOUR_STEPS[nextIndex], targets), { scroll: false }),
    );
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape") leaveTour();
  }

  return (
    // sticky, а не fixed: в конце страницы карточка стоит под содержимым и ничего не закрывает.
    <section
      ref={cardRef}
      aria-label={t.label}
      data-tour-active={STEP_BLOCKS[step]}
      onKeyDown={handleKeyDown}
      className="sticky bottom-4 z-30 mx-4 mb-4 flex max-h-[60svh] scroll-pb-16 flex-col gap-3 overflow-y-auto rounded-xl border-2 border-primary bg-popover p-4 text-sm text-popover-foreground shadow-lg sm:w-96 sm:self-end md:mr-6"
    >
      <div className="flex flex-col gap-1">
        {/* «Выйти» сверху: на телефоне высокая карточка прокручивается, а выход виден всегда. */}
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-muted-foreground">
            {fillTemplate(t.progress, { step: index + 1, total: TOUR_STEPS.length })}
          </p>
          <Button type="button" variant="ghost" size="sm" onClick={leaveTour}>
            {t.exit}
          </Button>
        </div>
        <h2
          ref={headingRef}
          id={TITLE_ID}
          tabIndex={-1}
          aria-describedby={TEXT_ID}
          className="rounded-sm text-base font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring"
        >
          {t.steps[step].title}
        </h2>
        <p id={TEXT_ID}>{getText(step, targets)}</p>
      </div>
      {(step === "suggest" || step === "confirm") && (
        <TourExample key={step} canDecide={step === "confirm"} />
      )}
      {/* Закреплены: если текст не помещается, прокручивается он, а кнопки видны. */}
      <div className="sticky -bottom-4 -mx-4 -mb-4 flex flex-wrap items-center gap-2 bg-popover px-4 pt-1 pb-4">
        {index > 0 && (
          <Button
            type="button"
            variant="outline"
            aria-disabled={pending}
            onClick={() => goTo(index - 1)}
          >
            <ArrowLeftIcon aria-hidden data-icon="inline-start" />
            {t.back}
          </Button>
        )}
        {isLast ? (
          <Button type="button" onClick={leaveTour}>
            <CheckIcon aria-hidden data-icon="inline-start" />
            {t.finish}
          </Button>
        ) : (
          <Button type="button" aria-disabled={pending} onClick={() => goTo(index + 1)}>
            {t.next}
            <ArrowRightIcon aria-hidden data-icon="inline-end" />
          </Button>
        )}
      </div>
    </section>
  );
}
