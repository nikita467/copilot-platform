"use client";

import { BotIcon } from "lucide-react";

import { useAssistantHandle } from "@/components/shared/assistant/assistant-provider";
import { HEADER_TRIGGER_ID } from "@/components/shared/assistant/proposal-from-url";
import { Button } from "@/components/ui/button";
import { SheetTrigger } from "@/components/ui/sheet";
import messages from "@/messages/ru.json";

const t = messages.Assistant;

/** Кнопка-иконка для шапки. */
export function AssistantIconButton() {
  return (
    <SheetTrigger
      id={HEADER_TRIGGER_ID}
      handle={useAssistantHandle()}
      render={<Button variant="outline" size="icon" aria-label={t.open} title={t.open} />}
    >
      <BotIcon aria-hidden />
    </SheetTrigger>
  );
}

/** Кнопка с текстом для содержимого страницы. */
export function AskAssistantButton({ className }: { className?: string }) {
  return (
    <SheetTrigger
      handle={useAssistantHandle()}
      render={<Button variant="outline" className={className} />}
    >
      <BotIcon aria-hidden data-icon="inline-start" />
      {t.ask}
    </SheetTrigger>
  );
}
