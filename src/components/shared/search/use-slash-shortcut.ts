"use client";

import { useEffect, useEffectEvent, type RefObject } from "react";

import { isSearchShortcut, isTypingTarget } from "./search-text";

/** Элемент есть на экране? У скрытого через display: none нет ни одного прямоугольника. */
function isVisible(element: HTMLElement | null): boolean {
  return element !== null && element.getClientRects().length > 0;
}

/**
 * «/» с любого места страницы вызывает `onPress` — если человек сейчас не печатает в поле.
 * Какие нажатия подходят (в том числе в русской раскладке) — isSearchShortcut.
 * В шапке два поиска, для широкого и узкого экрана, и один из них всегда скрыт. Поэтому нажатие
 * срабатывает, только если `targetRef` виден: иначе его перехватил бы скрытый вариант.
 */
export function useSlashShortcut(
  targetRef: RefObject<HTMLElement | null>,
  onPress: () => void,
): void {
  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (!isSearchShortcut(event)) return;
    if (event.defaultPrevented || isTypingTarget(event.target as HTMLElement | null)) return;
    if (!isVisible(targetRef.current)) return;
    event.preventDefault();
    onPress();
  });

  useEffect(() => {
    const listener = (event: KeyboardEvent) => handleKeyDown(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);
}
