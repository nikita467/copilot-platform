import { z } from "zod";

import { fillTemplate } from "@/lib/fill-template";
import messages from "@/messages/ru.json";
import { ROOM_TITLE_MAX_LENGTH, ROOM_TYPES } from "@/modules/rooms/types";

// Проверка формы «Новая комната». Файл без импортов базы: им пользуются и сервер, и браузер.

const e = messages.Rooms.form.errors;

/** Больше людей в одной комнате не бывает: защита от огромного списка из браузера. */
export const MAX_PARTICIPANTS = 50;

export const ROOM_FIELDS = ["title", "type", "participantIds"] as const;
export type RoomField = (typeof ROOM_FIELDS)[number];

/** Что пришло из формы: строки как есть, участников может быть несколько. */
export type RoomFormValues = { title?: string; type?: string; participantIds?: string[] };
export type RoomFieldErrors = Partial<Record<RoomField, string>>;

const roomFormSchema = z.object({
  title: z
    .string({ error: e.titleRequired })
    .trim()
    .min(1, { error: e.titleRequired })
    .max(ROOM_TITLE_MAX_LENGTH, {
      error: fillTemplate(e.titleTooLong, { max: ROOM_TITLE_MAX_LENGTH }),
    }),
  type: z.enum(ROOM_TYPES, { error: e.type }),
  participantIds: z
    .array(z.uuid({ error: e.participants }), { error: e.participants })
    .max(MAX_PARTICIPANTS, { error: e.participants })
    .default([]),
});

export type RoomInput = z.infer<typeof roomFormSchema>;

type ParseResult =
  { success: true; data: RoomInput } | { success: false; fieldErrors: RoomFieldErrors };

/** Проверяет форму и отдаёт либо чистые данные, либо по одной ошибке на поле. */
export function parseRoomForm(values: RoomFormValues): ParseResult {
  const result = roomFormSchema.safeParse(values);
  if (result.success) return { success: true, data: result.data };

  const { fieldErrors } = z.flattenError(result.error);
  return {
    success: false,
    fieldErrors: {
      title: fieldErrors.title?.[0],
      type: fieldErrors.type?.[0],
      participantIds: fieldErrors.participantIds?.[0],
    },
  };
}
