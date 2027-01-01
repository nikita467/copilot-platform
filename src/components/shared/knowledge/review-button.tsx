"use client";

import { CircleCheckIcon, CircleXIcon } from "lucide-react";
import { useId, useState, useTransition } from "react";

import { reviewEntryAction, unreviewEntryAction } from "@/app/(app)/knowledge/actions";
import type { ReviewState } from "@/app/(app)/knowledge/form-state";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";

const t = messages.Knowledge.review;

type ReviewButtonProps = {
  entryId: string;
  /** Версия записи, которую человек видит. */
  version: string;
  reviewed: boolean;
  /** Что важно знать до нажатия. */
  hint?: string;
};

/**
 * «Отметить „Проверено“» или «Снять отметку». Это одна и та же кнопка: после нажатия меняется
 * только подпись, поэтому фокус не теряется.
 */
export function ReviewButton({ entryId, version, reviewed, hint }: ReviewButtonProps) {
  const [state, setState] = useState<ReviewState>(null);
  const [pending, startTransition] = useTransition();
  const hintId = useId();
  const Icon = reviewed ? CircleXIcon : CircleCheckIcon;

  // Запись поменяли уже после нажатия: прежнее «Отметка поставлена» стало бы неправдой.
  const outdated =
    state !== null && !state.isError && state.message !== (reviewed ? t.done : t.undone);

  function handleClick() {
    if (pending) return;
    setState(null);
    startTransition(async () => {
      try {
        setState(
          await (reviewed ? unreviewEntryAction(entryId) : reviewEntryAction(entryId, version)),
        );
      } catch (error) {
        // Сервер не ответил, например пропала сеть.
        console.error(error);
        setState({ message: t.errors.save, isError: true });
      }
    });
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-disabled={pending}
          aria-describedby={hint ? hintId : undefined}
          onClick={handleClick}
        >
          <Icon aria-hidden data-icon="inline-start" />
          {reviewed ? t.unmark : t.mark}
        </Button>
        {/* Всегда в разметке, чтобы скринридер заметил появление текста. */}
        <p role="status" className={cn(state?.isError && "text-destructive")}>
          {pending ? t.marking : outdated ? "" : (state?.message ?? "")}
        </p>
      </div>
      {hint && (
        <p id={hintId} className="text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  );
}
