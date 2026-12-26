"use client";

import { PlayIcon } from "lucide-react";
import { useId, useRef, useState } from "react";

import { runAiServiceAction } from "@/app/(app)/ai-services/actions";
import type { RunAiServiceState } from "@/app/(app)/ai-services/run-state";
import { RunModeBadge } from "@/components/shared/ai-services/run-mode-badge";
import { ErrorState } from "@/components/shared/error-state";
import { CardSkeleton } from "@/components/shared/skeletons";
import { NewTaskButton } from "@/components/shared/tasks/new-task/new-task-button";
import { Button } from "@/components/ui/button";
import { fillTemplate } from "@/lib/fill-template";
import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";
import type { AiServiceResult } from "@/modules/ai-services/types";

const t = messages.AiServices;

type AiServiceRunnerProps = {
  serviceId: string;
  name: string;
  /** null — сервис включён. */
  disabledReason: string | null;
};

type State = { status: "idle" } | { status: "running" } | RunAiServiceState;

/**
 * «Запустить» и результат. Кнопка на месте всегда, поэтому фокус не теряется; пока сервис работает
 * или выключен, она через aria-disabled, а не disabled: до неё можно дойти и услышать причину.
 */
export function AiServiceRunner({ serviceId, name, disabledReason }: AiServiceRunnerProps) {
  const [state, setState] = useState<State>({ status: "idle" });
  // ref, а не состояние: второй быстрый щелчок приходит раньше, чем React перерисует кнопку.
  const isRunning = useRef(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const reasonId = useId();

  // Сервис могли выключить, пока страница открыта: тогда причину приносит ответ сервера.
  const reason = state.status === "disabled" ? state.reason : disabledReason;
  const result = state.status === "done" ? state.result : null;

  async function handleRun() {
    if (isRunning.current || disabledReason !== null) return;
    isRunning.current = true;
    setState({ status: "running" });
    try {
      setState(await runAiServiceAction(serviceId));
    } catch (error) {
      // Сюда попадаем, если запрос не дошёл до сервера.
      console.error(error);
      setState({ status: "error" });
    } finally {
      isRunning.current = false;
    }
  }

  function handleRetry() {
    // «Повторить» сейчас исчезнет: без этого фокус потерялся бы.
    buttonRef.current?.focus();
    void handleRun();
  }

  return (
    <div className="flex flex-col gap-4 text-sm">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button
          ref={buttonRef}
          type="button"
          variant={reason === null ? "default" : "outline"}
          aria-label={fillTemplate(t.runFor, { name })}
          aria-disabled={state.status === "running" || reason !== null}
          aria-describedby={reason === null ? undefined : reasonId}
          onClick={() => void handleRun()}
          className={cn(
            state.status === "running" && "cursor-wait",
            reason !== null && "cursor-not-allowed",
          )}
        >
          <PlayIcon aria-hidden data-icon="inline-start" />
          {state.status === "running" ? t.running : t.run}
        </Button>
        {/* Всегда в разметке, чтобы скринридер заметил появление текста. */}
        <p id={reasonId} role="status">
          {reason !== null && fillTemplate(t.disabledReason, { reason })}
          {state.status === "forbidden" && messages.Auth.forbidden}
        </p>
      </div>
      {state.status === "running" && <CardSkeleton />}
      {state.status === "error" && (
        <ErrorState
          title={t.runErrorTitle}
          description={t.runErrorDescription}
          onRetry={handleRetry}
        />
      )}
      <div
        className={cn(
          result && "flex flex-col gap-4 rounded-xl border border-info/30 bg-info/10 p-6",
        )}
      >
        {/* Область тоже есть всегда. Кнопка создания задачи — снаружи: её зачитывать не нужно. */}
        <div aria-live="polite">{result && <Result result={result} />}</div>
        {result?.suggestedTask && (
          <div>
            <NewTaskButton label={t.createTask} initialTitle={result.suggestedTask.title} />
          </div>
        )}
      </div>
    </div>
  );
}

/** Ответ на синей подложке (правило проекта). Весь текст выводится как есть, без HTML. */
function Result({ result }: { result: AiServiceResult }) {
  return (
    <div className="flex flex-col gap-4 text-foreground">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-base font-semibold">{t.result}</h2>
        <RunModeBadge mode={result.mode} />
      </div>
      {result.mode === "demo" && <p>{t.demoNote}</p>}
      <p className="font-medium break-words text-heading">{result.summary}</p>
      {result.sections.map((section) => (
        <div key={section.title} className="flex flex-col gap-2">
          <h3 className="font-medium">{section.title}</h3>
          <ul className="flex list-disc flex-col gap-1 pl-5">
            {section.items.map((item) => (
              <li key={item} className="break-words">
                {item}
              </li>
            ))}
          </ul>
        </div>
      ))}
      {result.suggestedTask && (
        <p className="break-words">
          {fillTemplate(t.suggestion, { title: result.suggestedTask.title })}
        </p>
      )}
    </div>
  );
}
