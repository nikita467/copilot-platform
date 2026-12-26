"use client";

import { PauseIcon, PlayIcon } from "lucide-react";
import { useActionState } from "react";

import { setAgentStatusAction } from "@/app/(app)/agents/actions";
import { INITIAL_AGENT_STATUS_STATE } from "@/app/(app)/agents/agent-status-state";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import messages from "@/messages/ru.json";
import type { AgentStatus } from "@/modules/agents/types";

const t = messages.Agents;

type AgentStatusButtonProps = { agentId: string; agentName: string; status: AgentStatus };

/**
 * «Поставить на паузу» или «Включить». Это одна и та же кнопка: после нажатия меняется только
 * подпись, поэтому фокус остаётся на месте. Пока сохраняется — aria-disabled, а не disabled.
 */
export function AgentStatusButton({ agentId, agentName, status }: AgentStatusButtonProps) {
  const [state, dispatch, pending] = useActionState(
    setAgentStatusAction.bind(null, agentId),
    INITIAL_AGENT_STATUS_STATE,
  );
  const isActive = status === "active";
  const Icon = isActive ? PauseIcon : PlayIcon;
  const label = isActive ? t.pause : t.resume;

  return (
    <form action={dispatch} className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <Button
        type="submit"
        name="status"
        value={isActive ? "paused" : "active"}
        variant={isActive ? "outline" : "default"}
        aria-label={`${label}: ${agentName}`}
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
        {pending ? t.saving : state.message}
      </p>
    </form>
  );
}
