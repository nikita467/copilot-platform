"use server";

import { revalidatePath } from "next/cache";

import { getCurrentMemberId } from "@/lib/current-member";
import { logActionError } from "@/lib/log-action-error";
import messages from "@/messages/ru.json";
import { markAllNotificationsRead, markNotificationRead } from "@/modules/notifications/service";

import { parseNotificationId } from "./query";

// Контроллер кнопок «Прочитано» и «Прочитать все»: проверяет вход и зовёт сервис.

const t = messages.Notifications;

/** Текст для role="status" и была ли это ошибка. */
export type MarkReadState = { message: string; isError: boolean };

/** Обновляет и страницу, и колокольчик в шапке: он лежит в общем layout. */
function refreshNotifications(): void {
  revalidatePath("/", "layout");
}

export async function markNotificationReadAction(rawId: string): Promise<MarkReadState> {
  const id = parseNotificationId(rawId);
  if (id === null) return { message: t.notFound, isError: true };

  try {
    const result = await markNotificationRead(id, await getCurrentMemberId());
    if (!result.success) return { message: t.notFound, isError: true };
  } catch (error) {
    logActionError(error);
    return { message: t.saveError, isError: true };
  }

  refreshNotifications();
  return { message: t.markedRead, isError: false };
}

export async function markAllNotificationsReadAction(): Promise<MarkReadState> {
  try {
    await markAllNotificationsRead(await getCurrentMemberId());
  } catch (error) {
    logActionError(error);
    return { message: t.saveError, isError: true };
  }

  refreshNotifications();
  return { message: t.markedAllRead, isError: false };
}
