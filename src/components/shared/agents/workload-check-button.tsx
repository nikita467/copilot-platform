"use client";

import { GaugeIcon } from "lucide-react";

import { runWorkloadCheckAction } from "@/app/(app)/team/actions";
import { AgentCheckButton } from "@/components/shared/agents/agent-check-button";
import messages from "@/messages/ru.json";

const t = messages.Agents.workloadCheck;

/** «Проверить нагрузку» — для «Планировщика нагрузки». */
export function WorkloadCheckButton() {
  return (
    <AgentCheckButton
      action={runWorkloadCheckAction}
      icon={GaugeIcon}
      label={t.button}
      checking={t.checking}
    />
  );
}
