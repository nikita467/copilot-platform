"use client";

import { Dialog } from "@base-ui/react/dialog";
import { createContext, type ReactNode, Suspense, useContext, useState } from "react";

import { AssistantPanel } from "@/components/shared/assistant/assistant-panel";
import { ProposalFromUrl } from "@/components/shared/assistant/proposal-from-url";
import { useAssistant } from "@/components/shared/assistant/use-assistant";

type AssistantHandle = ReturnType<typeof Dialog.createHandle>;

const AssistantContext = createContext<AssistantHandle | null>(null);

/** Связь кнопки с панелью. Благодаря ей фокус возвращается на ту кнопку, которой открыли. */
export function useAssistantHandle(): AssistantHandle {
  const handle = useContext(AssistantContext);
  if (handle === null) throw new Error("Кнопка ассистента должна быть внутри AssistantProvider");
  return handle;
}

/** Одна панель ассистента на всё приложение: история не теряется при переходах между разделами. */
export function AssistantProvider({ children }: { children: ReactNode }) {
  const [handle] = useState(() => Dialog.createHandle());
  const assistant = useAssistant();
  return (
    <AssistantContext value={handle}>
      {children}
      <AssistantPanel handle={handle} assistant={assistant} />
      {/* С cacheComponents адрес можно читать только внутри Suspense. */}
      <Suspense fallback={null}>
        <ProposalFromUrl handle={handle} onShow={assistant.showProposal} />
      </Suspense>
    </AssistantContext>
  );
}
