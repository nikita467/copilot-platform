"use client";

import { ChartLineIcon } from "lucide-react";

import { runMetricsCheckAction } from "@/app/(app)/agents/actions";
import { AgentCheckButton } from "@/components/shared/agents/agent-check-button";
import messages from "@/messages/ru.json";

const t = messages.Agents.metricsCheck;

/** «Проверить метрики» — для «Аналитика метрик». */
export function MetricsCheckButton() {
  return (
    <AgentCheckButton
      action={runMetricsCheckAction}
      icon={ChartLineIcon}
      label={t.button}
      checking={t.checking}
    />
  );
}
