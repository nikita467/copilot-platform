import { FlaskConicalIcon } from "lucide-react";

import messages from "@/messages/ru.json";
import type { AiRunMode } from "@/modules/ai-services/types";

/** Метка «Демо». У настоящего ответа метки нет. */
export function RunModeBadge({ mode }: { mode: AiRunMode }) {
  if (mode !== "demo") return null;
  return (
    <span className="inline-flex h-6 items-center gap-1 rounded-full border bg-card px-2 text-xs font-medium text-foreground">
      <FlaskConicalIcon aria-hidden className="size-3.5 shrink-0" />
      {messages.AiServices.modes.demo}
    </span>
  );
}
