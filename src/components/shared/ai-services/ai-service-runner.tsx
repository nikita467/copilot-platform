"use client";

import { PlayIcon } from "lucide-react";
import { useId, useRef, useState } from "react";

import { runAiServiceAction } from "@/app/(app)/ai-services/actions";
import type { RunAiServiceState } from "@/app/(app)/ai-services/run-state";
import { AiServiceCases } from "@/components/shared/ai-services/ai-service-cases";
import { AiServiceProposals } from "@/components/shared/ai-services/ai-service-proposals";
import { AiServiceResultText } from "@/components/shared/ai-services/ai-service-result";
import { ErrorState } from "@/components/shared/error-state";
import { CardSkeleton } from "@/components/shared/skeletons";
import { NewTaskButton } from "@/components/shared/tasks/new-task/new-task-button";
import { Button } from "@/components/ui/button";
import { fillTemplate } from "@/lib/fill-template";
import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";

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
  const done = state.status === "done" ? state : null;
  const result = done?.result;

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
      {/* Ответ — на синей подложке (правило проекта). */}
      <div
        className={cn(
          result && "flex flex-col gap-4 rounded-xl border border-info/30 bg-info/10 p-6",
        )}
      >
        {/* Область тоже есть всегда. Кнопки — снаружи: их зачитывать не нужно. */}
        <div aria-live="polite">{result && <AiServiceResultText result={result} />}</div>
        {done && <AiServiceProposals proposals={done.proposals} note={done.proposalsNote} />}
        {done && <AiServiceCases cases={done.cases} />}
        {result?.suggestedTask && (
          <div>
            <NewTaskButton label={t.createTask} initialTitle={result.suggestedTask.title} />
          </div>
        )}
      </div>
    </div>
  );
}
