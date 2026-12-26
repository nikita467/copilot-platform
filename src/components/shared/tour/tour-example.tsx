"use client";

import { FlaskConicalIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import messages from "@/messages/ru.json";
import type { ProposalDecision } from "@/modules/proposals/types";

const t = messages.Tour.example;

/**
 * Пример предложения ассистента. Нарочно не ProposalCard: та сохраняет решение в базу,
 * а здесь выбор живёт только в браузере и пропадает на следующем шаге.
 */
export function TourExample({ canDecide }: { canDecide: boolean }) {
  const [decision, setDecision] = useState<ProposalDecision | null>(null);
  const resultRef = useRef<HTMLParagraphElement>(null);

  // Кнопки исчезли: без этого фокус потерялся бы. Заодно скринридер прочитает результат.
  useEffect(() => {
    if (decision !== null) resultRef.current?.focus();
  }, [decision]);

  return (
    <div
      role="group"
      aria-label={t.label}
      className="flex flex-col gap-2 rounded-lg border border-info/30 bg-info/10 p-3 text-foreground"
    >
      <p className="flex items-center gap-1 text-xs font-medium">
        <FlaskConicalIcon aria-hidden className="size-3.5 shrink-0" />
        {t.note}
      </p>
      <p className="font-medium text-heading">{t.title}</p>
      {/* На шаге с решением причину не повторяем: её показал прошлый шаг, а на телефоне мало места. */}
      {!canDecide && <p>{t.reason}</p>}
      {canDecide && decision === null && (
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" onClick={() => setDecision("confirm")}>
            {t.confirm}
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => setDecision("reject")}>
            {t.reject}
          </Button>
        </div>
      )}
      {decision !== null && (
        <p
          ref={resultRef}
          tabIndex={-1}
          className="rounded-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring"
        >
          {t.result[decision]}
        </p>
      )}
    </div>
  );
}
