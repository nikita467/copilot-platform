"use server";

import { revalidatePath } from "next/cache";

import { getCurrentActor } from "@/lib/current-member";
import { logActionError } from "@/lib/log-action-error";
import messages from "@/messages/ru.json";
import {
  newRetroCardSchema,
  parseRoomEntityId,
  retroCardTextSchema,
} from "@/modules/rooms/room-input-schema";
import { addRetroCard, deleteRetroCard, updateRetroCard } from "@/modules/rooms/retro-service";

import type { RetroCardFormState, RoomActionState } from "./room-action-state";

// Контроллер доски ретро: проверяет вход схемой Zod и зовёт сервис. В базу не ходит.
// id комнаты и карточки приходят через .bind из браузера, поэтому их тоже проверяем.
// Права (участник, автор, ведущий, закрытая комната) проверяет сервис.

const t = messages.Rooms.room.retro;
const e = messages.Rooms.room.errors;

type Refusal = "not_found" | "closed" | "forbidden" | "role_forbidden";

/** Отказ сервиса → текст. «Не найдено» и «нельзя» у каждого действия свои. */
function refusalMessage(result: Refusal, notFound: string, forbidden: string): string {
  if (result === "closed") return e.closed;
  if (result === "role_forbidden") return messages.Auth.forbidden;
  return result === "forbidden" ? forbidden : notFound;
}

const refreshRoom = (roomId: string) => revalidatePath(`/rooms/${roomId}`);

const readText = (formData: FormData) => {
  const text = formData.get("text");
  return typeof text === "string" ? text : "";
};

/** Участник добавляет карточку. Колонка приходит скрытым полем формы. */
export async function addRetroCardAction(
  rawRoomId: string,
  previous: RetroCardFormState,
  formData: FormData,
): Promise<RetroCardFormState> {
  const text = readText(formData);
  const fail = (message: string) => ({ ...previous, text, message, isError: true });
  const roomId = parseRoomEntityId(rawRoomId);
  if (roomId === null) return fail(e.notFound);
  const parsed = newRetroCardSchema.safeParse({ column: formData.get("column"), text });
  if (!parsed.success) return fail(parsed.error.issues[0].message);

  try {
    const result = await addRetroCard(roomId, parsed.data, await getCurrentActor());
    if (result === "not_retro") return fail(e.notRetro);
    if (result !== "added") return fail(refusalMessage(result, e.notFound, e.onlyCardParticipants));
  } catch (error) {
    logActionError(error);
    return fail(e.saveError);
  }
  refreshRoom(roomId);
  return { text: "", message: t.add.added, isError: false, version: previous.version + 1 };
}

/** Автор правит текст своей карточки. */
export async function updateRetroCardAction(
  rawRoomId: string,
  rawCardId: string,
  previous: RetroCardFormState,
  formData: FormData,
): Promise<RetroCardFormState> {
  const text = readText(formData);
  const fail = (message: string) => ({ ...previous, text, message, isError: true });
  const [roomId, cardId] = [parseRoomEntityId(rawRoomId), parseRoomEntityId(rawCardId)];
  if (roomId === null || cardId === null) return fail(e.cardNotFound);
  const parsed = retroCardTextSchema.safeParse(text);
  if (!parsed.success) return fail(parsed.error.issues[0].message);

  let message = t.edit.saved;
  try {
    const result = await updateRetroCard(cardId, parsed.data, await getCurrentActor());
    if (result === "no_changes") message = t.edit.unchanged;
    else if (result !== "updated")
      return fail(refusalMessage(result, e.cardNotFound, e.onlyAuthor));
  } catch (error) {
    logActionError(error);
    return fail(e.saveError);
  }
  if (message === t.edit.saved) refreshRoom(roomId);
  return { text: parsed.data, message, isError: false, version: previous.version + 1 };
}

/** Автор или ведущий удаляет карточку. Подтверждение спрашивает интерфейс. */
export async function deleteRetroCardAction(
  rawRoomId: string,
  rawCardId: string,
): Promise<RoomActionState> {
  const [roomId, cardId] = [parseRoomEntityId(rawRoomId), parseRoomEntityId(rawCardId)];
  if (roomId === null || cardId === null) return { message: e.cardNotFound, isError: true };

  try {
    const result = await deleteRetroCard(cardId, await getCurrentActor());
    if (result !== "deleted") {
      const message = refusalMessage(result, e.cardNotFound, e.onlyAuthorOrFacilitator);
      return { message, isError: true };
    }
  } catch (error) {
    logActionError(error);
    return { message: e.saveError, isError: true };
  }
  refreshRoom(roomId);
  return { message: t.delete.deleted, isError: false };
}
