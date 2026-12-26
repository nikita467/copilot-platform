"use client";

import type { LucideIcon } from "lucide-react";
import { useActionState } from "react";

import {
  type AgentStatusState,
  INITIAL_AGENT_STATUS_STATE,
} from "@/app/(app)/agents/agent-status-state";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type AgentCheckButtonProps = {
  action: () => Promise<AgentStatusState>;
  icon: LucideIcon;
  label: string;
  /** Текст, пока проверка идёт. */
  checking: string;
};

/** Запуск проверки агента. По расписанию агенты пока не работают, поэтому начинает человек. */
export function AgentCheckButton({ action, icon: Icon, label, checking }: AgentCheckButtonProps) {
  const [state, dispatch, pending] = useActionState(action, INITIAL_AGENT_STATUS_STATE);

  return (
    <form action={dispatch} className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <Button
        type="submit"
        aria-disabled={pending}
        onClick={(event) => {
          if (pending) event.preventDefault();
        }}
        className={cn(pending && "cursor-wait")}
      >
        <Icon aria-hidden data-icon="inline-start" />
        {label}
      </Button>
      {/* Всегда в разметке, чтобы скринридер заметил появление текста. */}
      <p
        role="status"
        className={cn("min-h-5 text-sm", state.isError ? "text-destructive" : "text-foreground")}
      >
        {pending ? checking : state.message}
      </p>
    </form>
  );
}
