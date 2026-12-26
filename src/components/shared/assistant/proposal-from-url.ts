"use client";

import type { Dialog } from "@base-ui/react/dialog";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";

import { PROPOSAL_PARAM } from "@/components/shared/notifications/notification-view";

/** id кнопки в шапке: на неё вернётся фокус, если панель открылась по ссылке. */
export const HEADER_TRIGGER_ID = "assistant-header-trigger";

type ProposalFromUrlProps = {
  handle: ReturnType<typeof Dialog.createHandle>;
  onShow: (proposalId: string) => void;
};

/** Ссылка из уведомления: ?proposal=… в адресе открывает панель с этой карточкой. */
export function ProposalFromUrl({ handle, onShow }: ProposalFromUrlProps) {
  const proposalId = useSearchParams().get(PROPOSAL_PARAM);
  // В режиме разработки React запускает эффект дважды: второй раз карточку не добавляем.
  const shown = useRef<string | null>(null);

  useEffect(() => {
    if (proposalId === shown.current) return;
    shown.current = proposalId;
    if (proposalId === null) return;
    onShow(proposalId);
    handle.open(HEADER_TRIGGER_ID);
  }, [proposalId, handle, onShow]);

  return null;
}

/**
 * Панель закрыли — убираем параметр из адреса, иначе после перезагрузки она открылась бы снова.
 * replaceState не перезагружает данные страницы, а useSearchParams изменение видит.
 */
export function clearProposalFromUrl(): void {
  const url = new URL(window.location.href);
  if (!url.searchParams.has(PROPOSAL_PARAM)) return;
  url.searchParams.delete(PROPOSAL_PARAM);
  window.history.replaceState(null, "", url);
}
