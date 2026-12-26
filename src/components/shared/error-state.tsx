import { RotateCwIcon, TriangleAlertIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import messages from "@/messages/ru.json";

type ErrorStateProps = {
  title: string;
  description: string;
  onRetry: () => void;
};

/**
 * Состояние «ошибка»: что случилось и кнопка «Повторить». По виду в паре с EmptyState.
 * role="alert" — чтобы скринридер сразу сообщил об ошибке.
 */
export function ErrorState({ title, description, onRetry }: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-destructive/40 px-6 py-16 text-center"
    >
      <span className="flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
        <TriangleAlertIcon aria-hidden className="size-6" />
      </span>
      <h2 className="text-base font-semibold">{title}</h2>
      <p className="max-w-sm text-sm text-muted-foreground">{description}</p>
      <Button type="button" variant="outline" onClick={onRetry}>
        <RotateCwIcon aria-hidden data-icon="inline-start" />
        {messages.ErrorState.retry}
      </Button>
    </div>
  );
}
