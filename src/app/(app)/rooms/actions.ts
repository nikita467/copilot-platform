"use server";

import { revalidatePath } from "next/cache";

import { getCurrentActor, getCurrentMemberId } from "@/lib/current-member";
import { logActionError } from "@/lib/log-action-error";
import messages from "@/messages/ru.json";
import { parseRoomForm } from "@/modules/rooms/create-room-schema";
import { createRoom, getParticipantOptions } from "@/modules/rooms/service";
import type { RoomMember } from "@/modules/rooms/types";

import { initialRoomFormState, readRoomForm, type RoomFormState } from "./form-state";

// Контроллер раздела «Комнаты»: проверяет вход схемой Zod и зовёт сервис. В базу не ходит.

const form = messages.Rooms.form;

/** Создаёт комнату от имени текущего человека: он становится ведущим. */
export async function createRoomAction(
  _previous: RoomFormState,
  formData: FormData,
): Promise<RoomFormState> {
  const state = initialRoomFormState(readRoomForm(formData));
  const parsed = parseRoomForm(state.values);
  if (!parsed.success) return { ...state, fieldErrors: parsed.fieldErrors };

  try {
    const result = await createRoom(parsed.data, await getCurrentActor());
    if (result.status === "role_forbidden") return { ...state, formError: messages.Auth.forbidden };
    if (result.status === "participant_not_found") {
      return { ...state, fieldErrors: { participantIds: form.errors.participantNotFound } };
    }
    revalidatePath("/rooms");
    return { ...state, saved: { id: result.id, title: parsed.data.title } };
  } catch (error) {
    logActionError(error);
    return { ...state, formError: form.saveError };
  }
}

export type RoomFormOptions = { members: RoomMember[]; currentMemberId: string };

/** Команда для формы: грузится, когда форму открывают. */
export async function loadRoomFormOptionsAction(): Promise<RoomFormOptions> {
  const [members, currentMemberId] = await Promise.all([
    getParticipantOptions(),
    getCurrentMemberId(),
  ]);
  return { members, currentMemberId };
}
